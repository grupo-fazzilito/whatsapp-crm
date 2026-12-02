import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { normalizeRaw } from '@/lib/db/compat'
import { creditBalance, spendCredits } from './credits'
import { hasActiveSubscription } from './subscriptions'

// The same WhatsApp / Instagram / Facebook / TikTok / Telegram account
// connected in several businesses: someone may be opening free accounts to
// collect welcome credits. channel_registrations (filled by a trigger on
// channels, kept after deletes) is the log; the admin decides what to do.

export interface ReusedChannelRow {
  workspace_id: string
  workspace_name: string | null
  owner_email: string | null
  handle: string | null
  first_seen_at: string
  last_seen_at: string
  /** The business still exists. */
  exists: boolean
  /** The channel is connected there now. */
  connected: boolean
  paid: boolean
  balance: number
  abuse_notice_at: string | null
}

export interface ReusedChannel {
  type: string
  external_id: string
  rows: ReusedChannelRow[]
}

/** Every channel connected in more than one business, newest reuse first. */
export async function reusedChannels(): Promise<{ channels: ReusedChannel[]; registered: number }> {
  const raw = normalizeRaw(
    await prisma.$queryRaw<Record<string, unknown>[]>`
      SELECT r.type, r.external_id, r.workspace_id, COALESCE(w.name, r.workspace_name) AS workspace_name,
             r.owner_email, r.handle, r.first_seen_at, r.last_seen_at,
             (w.id IS NOT NULL) AS exists,
             EXISTS (SELECT 1 FROM channels c WHERE c.type = r.type AND c.external_id = r.external_id AND c.workspace_id = r.workspace_id) AS connected,
             w.abuse_notice_at
      FROM channel_registrations r
      LEFT JOIN workspaces w ON w.id = r.workspace_id
      WHERE (r.type, r.external_id) IN (
        SELECT type, external_id FROM channel_registrations GROUP BY type, external_id HAVING count(*) > 1
      )
      ORDER BY r.type, r.external_id, r.first_seen_at`,
  )
  const [{ n }] = normalizeRaw(await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM channel_registrations`)

  const ids = [...new Set(raw.filter((r) => r.exists).map((r) => String(r.workspace_id)))]
  const state = new Map(
    await Promise.all(ids.map(async (id) => [id, { paid: await hasActiveSubscription(id), balance: await creditBalance(id).catch(() => 0) }] as const)),
  )

  const groups = new Map<string, ReusedChannel>()
  for (const r of raw) {
    const key = `${r.type}:${r.external_id}`
    const g = groups.get(key) ?? { type: String(r.type), external_id: String(r.external_id), rows: [] }
    const s = state.get(String(r.workspace_id))
    g.rows.push({
      workspace_id: String(r.workspace_id),
      workspace_name: (r.workspace_name as string | null) ?? null,
      owner_email: (r.owner_email as string | null) ?? null,
      handle: (r.handle as string | null) ?? null,
      first_seen_at: String(r.first_seen_at),
      last_seen_at: String(r.last_seen_at),
      exists: !!r.exists,
      connected: !!r.connected,
      paid: s?.paid ?? false,
      balance: Number(s?.balance ?? 0),
      abuse_notice_at: (r.abuse_notice_at as string | null) ?? null,
    })
    groups.set(key, g)
  }
  const latest = (g: ReusedChannel) => Math.max(...g.rows.map((r) => new Date(r.first_seen_at).getTime()))
  return { channels: [...groups.values()].sort((a, b) => latest(b) - latest(a)), registered: Number(n ?? 0) }
}

export type RemoveCreditsResult = { ok: true; removed: number } | { ok: false; error: 'not_found' | 'paid_plan' | 'not_reused' }

/**
 * Takes every credit of a free business that reuses a channel of another
 * business, and shows its owner a notice the next time they open the panel.
 * A paying business keeps everything.
 */
export async function removeAbuseCredits(workspaceId: string, actorId: string | null): Promise<RemoveCreditsResult> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { id: true } }).catch(() => null)
  if (!ws) return { ok: false, error: 'not_found' }
  if (await hasActiveSubscription(workspaceId)) return { ok: false, error: 'paid_plan' }
  const [{ reused }] = normalizeRaw(
    await prisma.$queryRaw<{ reused: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM channel_registrations mine JOIN channel_registrations other
          ON other.type = mine.type AND other.external_id = mine.external_id AND other.workspace_id <> mine.workspace_id
        WHERE mine.workspace_id = ${workspaceId}::uuid
      ) AS reused`,
  )
  if (!reused) return { ok: false, error: 'not_reused' }

  const balance = Math.floor(await creditBalance(workspaceId))
  if (balance > 0) {
    await spendCredits({ workspaceId, amount: balance, action: 'adjustment', conversationId: null, partial: true, note: 'Canales repetidos en varias cuentas gratis', actorId })
  }
  await prisma.workspaces.update({ where: { id: workspaceId }, data: { abuse_notice_at: new Date(), abuse_notice_seen_at: null } })
  return { ok: true, removed: Math.max(0, balance) }
}

/** True when the owner has a notice about removed credits still to read. */
export async function pendingAbuseNotice(workspaceId: string): Promise<boolean> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { abuse_notice_at: true, abuse_notice_seen_at: true } }).catch(() => null)
  return !!ws?.abuse_notice_at && (!ws.abuse_notice_seen_at || ws.abuse_notice_seen_at < ws.abuse_notice_at)
}

export async function ackAbuseNotice(workspaceId: string): Promise<void> {
  await prisma.workspaces.update({ where: { id: workspaceId }, data: { abuse_notice_seen_at: new Date() } })
}
