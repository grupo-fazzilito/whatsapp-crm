import 'server-only'
import crypto from 'crypto'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { Prisma } from '@/generated/prisma/client'
import { effectiveSections, type SectionKey } from './sections'
import { effectiveInboxScope, type InboxScope } from '@/lib/inbox/scope'

export function newInviteToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString('base64url')
  return { token, hash: hashInviteToken(token) }
}

export function hashInviteToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export interface PendingInvitation {
  id: string
  workspace_id: string
  email: string
  role: 'admin' | 'agent'
  /** Sections an agent may open (null = all). */
  sections: SectionKey[] | null
  /** What an agent's inbox shows (always 'all' for admins). */
  inbox_scope: InboxScope
  /** Sees customers' phone and email (always for admins). */
  can_see_contact_data: boolean
  workspace_name: string
}

/** Valid (unexpired, unaccepted) invitation for a raw token, or null. */
export async function findPendingInvitation(token: string): Promise<PendingInvitation | null> {
  if (!token || token.length < 20) return null
  // Platform client: the token is all we know until the invitation is found.
  const data = await prisma.workspace_invitations
    .findUnique({
      where: { token_hash: hashInviteToken(token) },
      select: { id: true, workspace_id: true, email: true, role: true, sections: true, inbox_scope: true, can_see_contact_data: true, expires_at: true, accepted_at: true, workspaces: { select: { name: true } } },
    })
    .catch((err) => {
      console.error('[invitations] lookup failed:', err instanceof Error ? err.message : err)
      return null
    })
  if (!data || data.accepted_at || new Date(data.expires_at) < new Date()) return null
  const ws = data.workspaces as { name: string } | null
  return {
    id: data.id,
    workspace_id: data.workspace_id,
    email: data.email,
    role: data.role as PendingInvitation['role'],
    sections: effectiveSections(data.role as PendingInvitation['role'], data.sections),
    inbox_scope: effectiveInboxScope(data.role, data.inbox_scope),
    can_see_contact_data: data.role !== 'agent' || data.can_see_contact_data,
    workspace_name: ws?.name ?? '',
  }
}

/** Adds the user to the workspace and marks the invitation accepted. */
export async function acceptInvitation(inv: PendingInvitation, userId: string): Promise<void> {
  const db = tenantDb(inv.workspace_id)
  await db.workspace_members.createMany({
    data: [{ workspace_id: inv.workspace_id, user_id: userId, role: inv.role, sections: inv.sections ?? Prisma.DbNull, inbox_scope: inv.inbox_scope, can_see_contact_data: inv.can_see_contact_data, status: 'active' }],
    skipDuplicates: true,
  })
  await db.workspace_invitations
    .updateMany({ where: { id: inv.id }, data: { accepted_at: new Date() } })
    .catch((err) => console.error('[invitations] mark accepted failed:', err instanceof Error ? err.message : err))
}
