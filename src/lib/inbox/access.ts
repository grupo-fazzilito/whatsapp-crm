import 'server-only'
import { prisma } from '@/lib/db/prisma'
import type { TenantDb } from '@/lib/db/tenant'
import { ALL_ACCESS, accessAllows, conversationFilter, effectiveInboxScope, type InboxAccess } from './scope'

// Server side of the inbox scope (see ./scope.ts). The member's access is
// resolved once per request and folded into their tenant client, so every
// read of conversations and of what hangs off them (messages, events, tags,
// reactions, calls) only returns what that member's inbox shows.

/** Access of a member from their role, stored scope and (for 'teams') their teams. */
export async function resolveInboxAccess(workspaceId: string, userId: string, role: string | null | undefined, stored: unknown): Promise<InboxAccess> {
  const scope = effectiveInboxScope(role, stored)
  if (scope === 'all') return ALL_ACCESS
  if (scope === 'assigned') return { kind: 'assigned', userId }
  // Platform client: membership rows of this one workspace and user.
  const rows = await prisma.team_members.findMany({ where: { workspace_id: workspaceId, user_id: userId }, select: { team_id: true } })
  return { kind: 'teams', userId, teamIds: rows.map((r) => r.team_id) }
}

/** Access of a user in a workspace, read from their membership (none = nothing visible). */
export async function memberInboxAccess(workspaceId: string, userId: string): Promise<InboxAccess | null> {
  const m = await prisma.workspace_members.findFirst({
    where: { workspace_id: workspaceId, user_id: userId, status: 'active' },
    select: { role: true, inbox_scope: true },
  })
  if (!m) return null
  return resolveInboxAccess(workspaceId, userId, m.role, m.inbox_scope)
}

// Long-lived readers (the realtime stream) re-read the access at most every 30 s.
const TTL_MS = 30_000
const g = globalThis as unknown as { inboxAccessCache?: Map<string, { at: number; access: InboxAccess | null }> }
const cache = (g.inboxAccessCache ??= new Map())

export async function cachedMemberInboxAccess(workspaceId: string, userId: string, now = Date.now()): Promise<InboxAccess | null> {
  const key = `${workspaceId}:${userId}`
  const hit = cache.get(key)
  if (hit && now - hit.at < TTL_MS) return hit.access
  const access = await memberInboxAccess(workspaceId, userId).catch(() => hit?.access ?? null)
  cache.set(key, { at: now, access })
  if (cache.size > 5000) for (const [k, v] of cache) if (now - v.at > TTL_MS) cache.delete(k)
  return access
}

/** Whether this member's inbox shows the conversation (a missing one: false). */
export async function conversationVisible(access: InboxAccess, conversationId: string): Promise<boolean> {
  if (access.kind === 'all') return true
  const conv = await prisma.conversations.findUnique({ where: { id: conversationId }, select: { assigned_agent_id: true, team_id: true } })
  return !!conv && accessAllows(access, conv)
}

/** Members (rows with user_id, role, inbox_scope) whose inbox shows this conversation. */
export async function filterByInboxScope<T extends { user_id: string; role: string | null; inbox_scope?: unknown }>(
  workspaceId: string,
  members: T[],
  conv: { assigned_agent_id?: string | null; team_id?: string | null },
): Promise<T[]> {
  const out: T[] = []
  for (const m of members) {
    if (effectiveInboxScope(m.role, m.inbox_scope) === 'all') out.push(m)
    else if (accessAllows(await resolveInboxAccess(workspaceId, m.user_id, m.role, m.inbox_scope), conv)) out.push(m)
  }
  return out
}

const READS = new Set(['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy'])
const WHERE_WRITES = new Set(['update', 'updateMany', 'updateManyAndReturn', 'delete', 'deleteMany'])
/** Models that belong to one conversation (relation `conversations`). */
const CHILD_MODELS = new Set(['messages', 'conversation_events', 'conversation_tags', 'message_reactions', 'whatsapp_calls'])

export class InboxScopeError extends Error {
  constructor() {
    super('Conversation not found')
    this.name = 'InboxScopeError'
  }
}

function and(where: unknown, extra: Record<string, unknown>): Record<string, unknown> {
  const w = (where ?? {}) as Record<string, unknown>
  // Keep the unique keys at the top level (findUnique / update need them).
  return { ...w, AND: [...(Array.isArray(w.AND) ? w.AND : w.AND ? [w.AND] : []), extra] }
}

/**
 * The tenant client of a member whose inbox is limited: conversations and
 * their messages/events/tags/reactions/calls outside it are invisible to
 * reads and untouched by updates and deletes; creating a child row in a
 * conversation outside it throws InboxScopeError. 'all' returns `db` as is.
 */
export function scopeTenantDb(db: TenantDb, access: InboxAccess): TenantDb {
  const filter = conversationFilter(access)
  if (!filter) return db
  const child = { conversations: { is: filter } }
  return db.$extends({
    name: 'inbox-scope',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const a = (args ?? {}) as Record<string, unknown>
          if (model === 'conversations') {
            if (READS.has(operation) || WHERE_WRITES.has(operation)) return query({ ...a, where: and(a.where, filter) } as typeof args)
            if (operation === 'upsert') return query({ ...a, where: and(a.where, filter) } as typeof args)
            return query(args)
          }
          if (CHILD_MODELS.has(model)) {
            if (READS.has(operation) || WHERE_WRITES.has(operation) || operation === 'upsert') {
              return query({ ...a, where: and(a.where, child) } as typeof args)
            }
            if (operation === 'create' || operation === 'createMany' || operation === 'createManyAndReturn') {
              const rows = (Array.isArray(a.data) ? a.data : [a.data]) as { conversation_id?: string | null }[]
              const ids = [...new Set(rows.map((r) => r?.conversation_id).filter((x): x is string => !!x))]
              if (ids.length) {
                const seen = await db.conversations.count({ where: { AND: [{ id: { in: ids } }, filter] } })
                if (seen !== ids.length) throw new InboxScopeError()
              }
            }
          }
          return query(args)
        },
      },
    },
  }) as unknown as TenantDb
}
