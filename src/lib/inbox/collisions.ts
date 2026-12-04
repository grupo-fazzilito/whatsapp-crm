import 'server-only'
import type { TenantDb } from '@/lib/db/tenant'
import type { WorkspaceRole } from '@/lib/workspace/constants'
import { memberNames, notify } from './server'
import { notificationText } from './texts'

// Collisions in the shared inbox: who is looking at or typing in a
// conversation, and who may write in one assigned to someone else.
//
//  free     unassigned: anyone may write (the UI warns when two type at once)
//  mine     assigned to me
//  granted  assigned to someone else, who let me in (or I entered directly)
//  locked   assigned to someone else: I may only ask for access (or, as an
//           admin, enter without asking). Internal notes are never locked.
//
// An access row counts only while the conversation keeps the assignee it was
// given for: reassigning the chat closes everyone's access to it.

export type WriteState = 'free' | 'mine' | 'granted' | 'locked'
export type PresenceState = 'viewing' | 'typing'

/** A presence row older than this is stale (the tab closed without saying so). */
export const PRESENCE_TTL_MS = 60_000

interface ConvRef {
  id: string
  assigned_agent_id: string | null
}

const iso = (v: Date | string) => (v instanceof Date ? v.toISOString() : String(v))

const isAdmin = (role: WorkspaceRole) => role === 'owner' || role === 'admin'

/** Conversation as this member's (scoped) client sees it, or null. */
async function loadConv(db: TenantDb, conversationId: string): Promise<ConvRef | null> {
  return db.conversations.findFirst({ where: { id: conversationId }, select: { id: true, assigned_agent_id: true } })
}

export async function writeState(db: TenantDb, conv: ConvRef, userId: string): Promise<WriteState> {
  if (!conv.assigned_agent_id) return 'free'
  if (conv.assigned_agent_id === userId) return 'mine'
  const row = await db.conversation_access.findFirst({
    where: { conversation_id: conv.id, user_id: userId, assignee_id: conv.assigned_agent_id, status: { in: ['granted', 'direct'] } },
    select: { id: true },
  })
  return row ? 'granted' : 'locked'
}

/** Write state of a conversation by id (null when this member can't see it). */
export async function writeStateById(db: TenantDb, conversationId: string, userId: string): Promise<WriteState | null> {
  const conv = await loadConv(db, conversationId)
  return conv ? writeState(db, conv, userId) : null
}

/** Whether the assignee is around to answer a request (active member, marked available). */
async function assigneeAvailable(db: TenantDb, assigneeId: string): Promise<boolean> {
  const m = await db.workspace_members.findFirst({ where: { user_id: assigneeId, status: 'active' }, select: { available: true } })
  return !!m?.available
}

export interface Actor {
  workspaceId: string
  locale: string | null | undefined
  userId: string
  role: WorkspaceRole
}

export type AccessResult =
  | { ok: true; state: WriteState; status?: 'pending' | 'direct' }
  | { ok: false; error: 'not_found' | 'forbidden' }

/**
 * Asks for write access to a conversation assigned to someone else
 * ('request'), or enters without asking ('enter', admins and the owner).
 * Whoever asks while the assignee is unavailable enters directly. The
 * assignee is told either way.
 */
export async function requestAccess(db: TenantDb, actor: Actor, conversationId: string, mode: 'request' | 'enter'): Promise<AccessResult> {
  const conv = await loadConv(db, conversationId)
  if (!conv) return { ok: false, error: 'not_found' }
  const state = await writeState(db, conv, actor.userId)
  if (state !== 'locked') return { ok: true, state }
  if (mode === 'enter' && !isAdmin(actor.role)) return { ok: false, error: 'forbidden' }
  const assignee = conv.assigned_agent_id as string

  const direct = mode === 'enter' || !(await assigneeAvailable(db, assignee))
  const existing = await db.conversation_access.findFirst({
    where: { conversation_id: conv.id, user_id: actor.userId },
    select: { status: true, assignee_id: true },
  })
  // Asking twice while the first request still waits: no second notice.
  if (!direct && existing?.status === 'pending' && existing.assignee_id === assignee) return { ok: true, state, status: 'pending' }

  const status = direct ? 'direct' : 'pending'
  const now = new Date()
  await db.conversation_access.upsert({
    where: { conversation_id_user_id: { conversation_id: conv.id, user_id: actor.userId } },
    create: {
      workspace_id: actor.workspaceId,
      conversation_id: conv.id,
      user_id: actor.userId,
      assignee_id: assignee,
      status,
      decided_by: direct ? actor.userId : null,
      decided_at: direct ? now : null,
    },
    update: { assignee_id: assignee, status, decided_by: direct ? actor.userId : null, created_at: now, decided_at: direct ? now : null },
  })

  const names = await memberNames([actor.userId])
  const name = names.get(actor.userId) || notificationText(actor.locale, 'someone')
  await notify([
    {
      workspaceId: actor.workspaceId,
      userId: assignee,
      type: 'access',
      title: notificationText(actor.locale, direct ? 'accessEntered' : 'accessRequested', { actor: name }),
      conversationId: conv.id,
      actorId: actor.userId,
    },
  ])
  return { ok: true, state: direct ? 'granted' : 'locked', status }
}

export type DecideResult = { ok: true; status: 'granted' | 'denied' } | { ok: false; error: 'not_found' | 'forbidden' | 'stale' }

/** The assignee lets a pending request in, or turns it down. */
export async function decideAccess(db: TenantDb, userId: string, conversationId: string, requestId: string, allow: boolean): Promise<DecideResult> {
  const row = await db.conversation_access.findFirst({
    where: { id: requestId, conversation_id: conversationId },
    select: { id: true, conversation_id: true, assignee_id: true, status: true },
  })
  if (!row) return { ok: false, error: 'not_found' }
  const conv = await db.conversations.findFirst({ where: { id: row.conversation_id }, select: { assigned_agent_id: true } })
  if (!conv || conv.assigned_agent_id !== userId) return { ok: false, error: 'forbidden' }
  if (row.status !== 'pending' || row.assignee_id !== userId) return { ok: false, error: 'stale' }
  const status = allow ? 'granted' : 'denied'
  await db.conversation_access.update({ where: { id: row.id }, data: { status, decided_by: userId, decided_at: new Date() } })
  return { ok: true, status }
}

/** Heartbeat of an open conversation: viewing, typing, or left (row removed). */
export async function setPresence(db: TenantDb, workspaceId: string, conversationId: string, userId: string, state: PresenceState | 'left'): Promise<boolean> {
  if (state === 'left') {
    await db.conversation_presence.deleteMany({ where: { conversation_id: conversationId, user_id: userId } })
    return true
  }
  const conv = await loadConv(db, conversationId)
  if (!conv) return false
  const now = new Date()
  await db.conversation_presence.upsert({
    where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } },
    create: { workspace_id: workspaceId, conversation_id: conversationId, user_id: userId, state, updated_at: now },
    update: { state, updated_at: now },
  })
  // Tabs that closed without saying so: swept as others come and go.
  await db.conversation_presence.deleteMany({ where: { updated_at: { lt: new Date(now.getTime() - 10 * PRESENCE_TTL_MS) } } })
  return true
}

export interface CollisionSnapshot {
  state: WriteState
  canEnter: boolean
  assignee: { id: string; name: string; available: boolean } | null
  presence: { user_id: string; name: string; state: PresenceState; updated_at: string }[]
  /** My own request on this conversation (for its current assignee). */
  mine: { id: string; status: string } | null
  /** Requests waiting for me, as the assignee. */
  requests: { id: string; user_id: string; name: string; created_at: string }[]
}

/** Everything the thread needs to show presence, the lock and pending requests. */
export async function collisionSnapshot(db: TenantDb, conversationId: string, userId: string, role: WorkspaceRole, now = Date.now()): Promise<CollisionSnapshot | null> {
  const conv = await loadConv(db, conversationId)
  if (!conv) return null
  const assigneeId = conv.assigned_agent_id
  const [state, presence, access, member] = await Promise.all([
    writeState(db, conv, userId),
    db.conversation_presence.findMany({
      where: { conversation_id: conv.id, user_id: { not: userId }, updated_at: { gte: new Date(now - PRESENCE_TTL_MS) } },
      select: { user_id: true, state: true, updated_at: true },
      orderBy: { updated_at: 'desc' },
    }),
    assigneeId
      ? db.conversation_access.findMany({
          where: { conversation_id: conv.id, assignee_id: assigneeId, OR: [{ user_id: userId }, ...(assigneeId === userId ? [{ status: 'pending' }] : [])] },
          select: { id: true, user_id: true, status: true, created_at: true },
        })
      : Promise.resolve([]),
    assigneeId ? db.workspace_members.findFirst({ where: { user_id: assigneeId, status: 'active' }, select: { available: true } }) : Promise.resolve(null),
  ])
  const names = await memberNames([assigneeId, ...presence.map((p) => p.user_id), ...access.map((a) => a.user_id)])
  const mineRow = access.find((a) => a.user_id === userId)
  return {
    state,
    canEnter: isAdmin(role),
    assignee: assigneeId ? { id: assigneeId, name: names.get(assigneeId) ?? '', available: !!member?.available } : null,
    presence: presence.map((p) => ({ user_id: p.user_id, name: names.get(p.user_id) ?? '', state: p.state as PresenceState, updated_at: iso(p.updated_at) })),
    mine: mineRow ? { id: mineRow.id, status: mineRow.status } : null,
    requests: access
      .filter((a) => a.status === 'pending' && a.user_id !== userId)
      .map((a) => ({ id: a.id, user_id: a.user_id, name: names.get(a.user_id) ?? '', created_at: iso(a.created_at) })),
  }
}
