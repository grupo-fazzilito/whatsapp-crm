import 'server-only'
import { Client } from 'pg'
import { prisma } from '@/lib/db/prisma'
import { REALTIME_TABLES, type RealtimeChange, type RealtimeTable } from './types'
import { cachedMemberInboxAccess } from '@/lib/inbox/access'
import { accessAllows } from '@/lib/inbox/scope'
import { MASKED_FIELDS, maskRow } from '@/lib/contacts/mask'

// One LISTEN connection per server process; changes fan out to the SSE
// subscribers of the same workspace (see /api/realtime).

interface Subscriber {
  workspaceId: string
  userId: string
  send: (change: RealtimeChange) => void
}

interface HubState {
  client: Client | null
  connecting: Promise<void> | null
  subs: Set<Subscriber>
}

const g = globalThis as unknown as { realtimeHub?: HubState }
const hub: HubState = (g.realtimeHub ??= { client: null, connecting: null, subs: new Set() })

const TABLES = new Set<string>(REALTIME_TABLES)

interface Notice {
  t: string
  op: 'INSERT' | 'UPDATE' | 'DELETE'
  ws: string | null
  id: string | null
  old: Record<string, unknown> | null
}

type FindById = { findUnique(args: { where: { id: string } }): Promise<Record<string, unknown> | null> }

async function loadRow(table: RealtimeTable, id: string): Promise<Record<string, unknown> | null> {
  const model = (prisma as unknown as Record<string, FindById>)[table]
  return model.findUnique({ where: { id } }).catch(() => null)
}

/** Who may see a change: same workspace; notifications only their recipient. */
export function audience(change: RealtimeChange, sub: Pick<Subscriber, 'userId'>): boolean {
  if (change.table !== 'notifications') return true
  const row = change.eventType === 'DELETE' ? change.old : change.new
  return (row as { user_id?: unknown }).user_id === sub.userId
}

async function dispatch(raw: string) {
  let n: Notice
  try {
    n = JSON.parse(raw) as Notice
  } catch {
    return
  }
  if (!n.ws || !n.id || !TABLES.has(n.t)) return
  const targets = [...hub.subs].filter((s) => s.workspaceId === n.ws)
  if (!targets.length) return
  const table = n.t as RealtimeTable
  let change: RealtimeChange
  if (n.op === 'DELETE') {
    change = { table, eventType: 'DELETE', new: {}, old: n.old ?? { id: n.id } }
  } else {
    const row = await loadRow(table, n.id)
    if (!row) return
    // The WebRTC offer is fetched only by whoever answers the call; an AI
    // call's transcript is read from the conversation note, not pushed.
    if (table === 'whatsapp_calls') {
      delete row.sdp_offer
      delete row.ai_transcript
    }
    change = { table, eventType: n.op, new: row, old: { id: n.id } }
  }
  const scoped = await inboxScoped(change, targets)
  const masked = MASKED_FIELDS[change.table] ? { ...change, new: maskRow(change.table, change.new), old: maskRow(change.table, change.old) } : null
  for (const s of targets) {
    if (!audience(change, s)) continue
    const out = await scoped(s)
    if (!out) continue
    // Customer phone / email masked for members without that permission.
    s.send(masked && out === change && !(await seesContactData(s.workspaceId, s.userId)) ? masked : out)
  }
}

const contactDataCache = new Map<string, { at: number; ok: boolean }>()
const CONTACT_DATA_TTL_MS = 30_000

/** Whether a member may see customers' phone and email (cached briefly). */
async function seesContactData(workspaceId: string, userId: string, now = Date.now()): Promise<boolean> {
  const key = `${workspaceId}:${userId}`
  const hit = contactDataCache.get(key)
  if (hit && now - hit.at < CONTACT_DATA_TTL_MS) return hit.ok
  const m = await prisma.workspace_members
    .findFirst({ where: { workspace_id: workspaceId, user_id: userId, status: 'active' }, select: { role: true, can_see_contact_data: true } })
    .catch(() => null)
  const ok = !!m && (m.role !== 'agent' || m.can_see_contact_data !== false)
  contactDataCache.set(key, { at: now, ok })
  if (contactDataCache.size > 5000) for (const [k, v] of contactDataCache) if (now - v.at > CONTACT_DATA_TTL_MS) contactDataCache.delete(k)
  return ok
}

/** Tables whose rows belong to one conversation (the member's inbox scope applies). */
const CONVERSATION_TABLES = new Set<RealtimeTable>(['messages', 'conversation_tags', 'conversation_events', 'message_reactions', 'whatsapp_calls', 'conversation_presence', 'conversation_access'])

type Conv = { assigned_agent_id: string | null; team_id: string | null }

/**
 * Per subscriber: the change as their inbox may see it, or null. A
 * conversation that leaves someone's inbox (reassigned) reaches them as a
 * DELETE so their list drops it; its messages and the like never reach them.
 */
async function inboxScoped(change: RealtimeChange, targets: Subscriber[]): Promise<(s: Subscriber) => Promise<RealtimeChange | null>> {
  if (change.eventType === 'DELETE') return async () => change
  let conv: Conv | null | undefined
  if (change.table === 'conversations') conv = change.new as unknown as Conv
  else if (CONVERSATION_TABLES.has(change.table)) {
    const convId = (change.new as { conversation_id?: string | null }).conversation_id
    conv = convId ? await prisma.conversations.findUnique({ where: { id: convId }, select: { assigned_agent_id: true, team_id: true } }).catch(() => null) : null
  } else return async () => change
  if (!targets.length) return async () => null
  return async (s) => {
    const access = await cachedMemberInboxAccess(s.workspaceId, s.userId)
    if (!access) return null
    if (access.kind === 'all' || (conv && accessAllows(access, conv))) return change
    if (change.table === 'conversations') return { table: 'conversations', eventType: 'DELETE', new: {}, old: { id: change.old.id } }
    return null
  }
}

async function connect(): Promise<void> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  const client = new Client({ connectionString })
  client.on('notification', (msg) => {
    if (msg.channel === 'app_changes' && msg.payload) void dispatch(msg.payload)
  })
  const reset = (err?: unknown) => {
    if (hub.client !== client) return
    if (err) console.warn('[realtime] listener lost:', err instanceof Error ? err.message : err)
    hub.client = null
    client.end().catch(() => {})
    // Reconnect while someone is listening.
    if (hub.subs.size) setTimeout(() => void ensureListener().catch(() => {}), 2000)
  }
  client.on('error', reset)
  client.on('end', () => reset())
  await client.connect()
  await client.query('LISTEN app_changes')
  hub.client = client
}

export async function ensureListener(): Promise<void> {
  if (hub.client) return
  if (!hub.connecting) {
    hub.connecting = connect().finally(() => {
      hub.connecting = null
    })
  }
  return hub.connecting
}

/** Registers an SSE subscriber; returns the unsubscribe function. */
export async function subscribe(sub: Subscriber): Promise<() => void> {
  hub.subs.add(sub)
  await ensureListener()
  return () => {
    hub.subs.delete(sub)
  }
}
