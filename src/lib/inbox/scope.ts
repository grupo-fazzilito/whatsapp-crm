// Client-safe: what the inbox shows a member. Owners and admins always see
// every conversation; an agent sees every conversation ('all', the default),
// only those assigned to them ('assigned'), or those of their teams plus the
// ones assigned to them ('teams').
import type { WorkspaceRole } from '@/lib/workspace/constants'

export const INBOX_SCOPES = ['all', 'assigned', 'teams'] as const
export type InboxScope = (typeof INBOX_SCOPES)[number]

export function isInboxScope(v: unknown): v is InboxScope {
  return typeof v === 'string' && (INBOX_SCOPES as readonly string[]).includes(v)
}

/** Stored value → scope ('all' for anything unknown). */
export function normalizeInboxScope(v: unknown): InboxScope {
  return isInboxScope(v) ? v : 'all'
}

/** Effective scope for a role: owners and admins always 'all'. */
export function effectiveInboxScope(role: WorkspaceRole | string | null | undefined, stored: unknown): InboxScope {
  if (role === 'owner' || role === 'admin') return 'all'
  return normalizeInboxScope(stored)
}

/** Resolved access of one member: who they are and the teams they belong to. */
export type InboxAccess =
  | { kind: 'all' }
  | { kind: 'assigned'; userId: string }
  | { kind: 'teams'; userId: string; teamIds: string[] }

export const ALL_ACCESS: InboxAccess = { kind: 'all' }

/** Whether a conversation (its assignee and team) is in this member's inbox. */
export function accessAllows(a: InboxAccess, conv: { assigned_agent_id?: string | null; team_id?: string | null }): boolean {
  if (a.kind === 'all') return true
  if (conv.assigned_agent_id && conv.assigned_agent_id === a.userId) return true
  if (a.kind === 'teams') return !!conv.team_id && a.teamIds.includes(conv.team_id)
  return false
}

/** Prisma `where` on conversations for this access; null = no restriction. */
export function conversationFilter(a: InboxAccess): Record<string, unknown> | null {
  if (a.kind === 'all') return null
  if (a.kind === 'assigned') return { assigned_agent_id: a.userId }
  return { OR: [{ assigned_agent_id: a.userId }, ...(a.teamIds.length ? [{ team_id: { in: a.teamIds } }] : [])] }
}
