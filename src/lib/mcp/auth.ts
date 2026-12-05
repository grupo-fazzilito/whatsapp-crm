import 'server-only'
import { prisma } from '@/lib/db/prisma'
import type { WorkspaceRole } from '@/lib/workspace/constants'
import type { Workspace } from '@/lib/workspace/types'
import { authenticateApiKey } from '@/lib/public-api/auth'
import { bearerToken, parseApiKey } from '@/lib/public-api/keys'
import type { McpActor } from './actor'
import { effectiveSections, mayUseMcp } from '@/lib/workspace/sections'
import { resolveInboxAccess } from '@/lib/inbox/access'
import { verifyAccessToken } from './oauth'

// Who is calling /api/mcp: an OAuth connection (Claude, ChatGPT...) or an
// API key with the `mcp` scope (Claude Code, n8n...). Either way the call
// runs as a person of the business, who must still be an active member
// there right now, with their current role.

export interface McpPrincipal {
  actor: McpActor
  connectionId: string | null
  apiKeyId: string | null
  clientName: string
  /** For the SDK's authInfo. */
  token: string
  clientId: string
  expiresAt?: number
}

export type McpAuthResult = { ok: true; principal: McpPrincipal } | { ok: false; reason: 'missing' | 'invalid' | 'forbidden' }

async function actorFor(userId: string, workspaceId: string): Promise<McpActor | null> {
  return memberActor(userId, workspaceId, { requireMcp: true })
}

/**
 * The person as an active member of the business, with their current role,
 * sections and inbox scope. `requireMcp` also asks for the MCP connector
 * permission (the Marian assistant doesn't need it).
 */
export async function memberActor(userId: string, workspaceId: string, opts: { requireMcp: boolean }): Promise<McpActor | null> {
  const [user, member, workspace] = await Promise.all([
    prisma.users.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, email_verified: true, banned: true, delete_after: true } }).catch(() => null),
    prisma.workspace_members.findFirst({ where: { user_id: userId, workspace_id: workspaceId, status: 'active' }, select: { role: true, sections: true, inbox_scope: true, can_see_contact_data: true } }).catch(() => null),
    prisma.workspaces.findFirst({ where: { id: workspaceId } }).catch(() => null),
  ])
  if (!user || user.banned || !member || !workspace) return null
  // An account being deleted, or a business closed until it is deleted with its owner's account.
  if (user.delete_after || workspace.deletion_pending_until) return null
  const role = member.role as WorkspaceRole
  // Checked on every request: taking the setting away cuts existing connections.
  if (opts.requireMcp && !mayUseMcp(member)) return null
  return {
    user: { id: user.id, email: user.email, name: user.name ?? '', emailVerified: !!user.email_verified, impersonatedBy: null },
    workspace: workspace as unknown as Workspace,
    role,
    sections: effectiveSections(role, member.sections),
    inbox: await resolveInboxAccess(workspaceId, userId, role, member.inbox_scope),
    contactData: role !== 'agent' || member.can_see_contact_data !== false,
  }
}

export async function authenticateMcp(request: Request): Promise<McpAuthResult> {
  const token = bearerToken(request.headers.get('authorization'))
  if (!token) return { ok: false, reason: 'missing' }

  if (parseApiKey(token)) {
    const res = await authenticateApiKey(request)
    if (!res.ok) return { ok: false, reason: 'invalid' }
    if (!res.ctx.scopes.includes('mcp')) return { ok: false, reason: 'forbidden' }
    if (!res.ctx.createdBy) return { ok: false, reason: 'forbidden' }
    const actor = await actorFor(res.ctx.createdBy, res.ctx.workspace.id)
    if (!actor) return { ok: false, reason: 'forbidden' }
    return { ok: true, principal: { actor, connectionId: null, apiKeyId: res.ctx.keyId, clientName: `API: ${res.ctx.keyName}`, token, clientId: `api_key:${res.ctx.keyId}` } }
  }

  const access = await verifyAccessToken(token)
  if (!access) return { ok: false, reason: 'invalid' }
  const actor = await actorFor(access.userId, access.workspaceId)
  if (!actor) return { ok: false, reason: 'forbidden' }
  return {
    ok: true,
    principal: { actor, connectionId: access.connectionId, apiKeyId: null, clientName: access.clientName, token, clientId: access.clientId, expiresAt: access.expiresAt },
  }
}
