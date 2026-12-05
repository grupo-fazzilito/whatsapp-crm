import 'server-only'
import { cookies, headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { getSessionUser, type AppUser } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { tenantDb, type TenantDb } from '@/lib/db/tenant'
import { WORKSPACE_COOKIE, hasRole, isUuid, type WorkspaceRole } from './constants'
import type { Workspace } from './types'
import { apiAllowed, effectiveSections, manageApiAllowed, settingApiAllowed, type SectionKey } from './sections'
import { currentMcpActor } from '@/lib/mcp/actor'
import { resolveInboxAccess, scopeTenantDb } from '@/lib/inbox/access'
import { normalizeInboxScope, type InboxAccess, type InboxScope } from '@/lib/inbox/scope'
import { maskingDb } from '@/lib/contacts/mask-db'

export interface WorkspaceContext {
  user: AppUser
  workspace: Workspace
  role: WorkspaceRole
  /** Panel sections this person may open (null = all; owners/admins always null). */
  sections: SectionKey[] | null
  /** What their inbox shows (owners/admins always all). */
  inbox: InboxAccess
  /** Sees customers' phone and email (owners/admins always). Without it, `db` masks them. */
  contactData: boolean
  /** Prisma client confined to `workspace` and, for conversations, to `inbox` (use this). */
  db: TenantDb
}

export interface Membership {
  role: WorkspaceRole
  sections: SectionKey[] | null
  /** Stored inbox scope of the membership. */
  inboxScope: InboxScope
  /** Sees customers' phone and email (owners/admins always). */
  contactData: boolean
  workspace: Workspace
}

/** Owners and admins always see customer contact data; agents when allowed. */
export function seesContactData(role: WorkspaceRole, allowed: boolean | null | undefined): boolean {
  return role !== 'agent' || allowed !== false
}

/** The member's client: workspace + inbox scope, and masking when they may not see contact data. */
function memberDb(workspaceId: string, inbox: InboxAccess, contactData: boolean): TenantDb {
  const db = scopeTenantDb(tenantDb(workspaceId), inbox)
  return contactData ? db : maskingDb(db)
}

/**
 * Every active workspace the user belongs to, oldest first. Businesses closed
 * because their only owner is deleting the account (deletion_pending_until)
 * are left out — the switcher, the apps and MCP consent never offer them —
 * unless `includeClosed` (only to show the deletion notice).
 */
export async function listMemberships(userId: string, opts: { includeClosed?: boolean } = {}): Promise<Membership[]> {
  // Platform client: memberships of one user across workspaces.
  const data = await prisma.workspace_members.findMany({
    where: { user_id: userId, status: 'active', ...(opts.includeClosed ? {} : { workspaces: { deletion_pending_until: null } }) },
    select: { role: true, sections: true, inbox_scope: true, can_see_contact_data: true, created_at: true, workspaces: true },
    orderBy: { created_at: 'asc' },
  })
  return data
    .filter((m) => m.workspaces)
    .map((m) => ({
      role: m.role as WorkspaceRole,
      sections: effectiveSections(m.role as WorkspaceRole, m.sections),
      inboxScope: normalizeInboxScope(m.inbox_scope),
      contactData: seesContactData(m.role as WorkspaceRole, m.can_see_contact_data),
      workspace: m.workspaces as unknown as Workspace,
    }))
}

/**
 * Resolves the signed-in user and their active workspace (cookie, falling
 * back to their first membership). Returns null when signed out or when
 * the user has no workspace at all.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext | null> {
  return (await resolveWorkspaceContext()).ctx
}

/**
 * Why a signed-in person can't use the app right now: they asked to delete
 * their account (they only see /account-deletion to cancel it), or every
 * business they belong to is closed because its only owner did.
 */
export type AccessBlock =
  | { kind: 'account_deletion'; until: string }
  | { kind: 'workspace_deletion'; until: string; workspaceName: string }

/** The block for the signed-in person, or null when they can use the app (or are signed out). */
export async function getAccessBlock(): Promise<AccessBlock | null> {
  return (await resolveWorkspaceContext()).block
}

const isClosed = (w: Workspace) => !!w.deletion_pending_until

async function resolveWorkspaceContext(): Promise<{ ctx: WorkspaceContext | null; block: AccessBlock | null }> {
  // Inside an MCP tool call: the business the connection was approved for
  // (membership, role and pending deletions checked by /api/mcp on every request).
  const actor = currentMcpActor()
  if (actor) {
    return {
      ctx: {
        user: actor.user,
        workspace: actor.workspace,
        role: actor.role,
        sections: actor.sections,
        inbox: actor.inbox,
        contactData: actor.contactData,
        db: memberDb(actor.workspace.id, actor.inbox, actor.contactData),
      },
      block: null,
    }
  }

  const user = await getSessionUser()
  if (!user) return { ctx: null, block: null }

  const [all, account] = await Promise.all([
    listMemberships(user.id, { includeClosed: true }),
    prisma.users.findUnique({ where: { id: user.id }, select: { delete_after: true } }).catch(() => null),
  ])
  if (account?.delete_after) return { ctx: null, block: { kind: 'account_deletion', until: new Date(account.delete_after).toISOString() } }
  // Businesses closed because their only owner is deleting their account stay out of reach.
  const memberships = all.filter((m) => !isClosed(m.workspace))
  if (memberships.length === 0) {
    const closed = all[0]?.workspace
    return { ctx: null, block: closed ? { kind: 'workspace_deletion', until: new Date(closed.deletion_pending_until as string).toISOString(), workspaceName: closed.name } : null }
  }

  const cookieStore = await cookies()
  const wanted = cookieStore.get(WORKSPACE_COOKIE)?.value
  const active =
    (isUuid(wanted) && memberships.find((m) => m.workspace.id === wanted)) || memberships[0]

  const inbox = await resolveInboxAccess(active.workspace.id, user.id, active.role, active.inboxScope)
  return {
    ctx: {
      user,
      workspace: active.workspace,
      role: active.role,
      sections: active.sections,
      inbox,
      contactData: active.contactData,
      db: memberDb(active.workspace.id, inbox, active.contactData),
    },
    block: null,
  }
}

type Guarded =
  | { ok: true; ctx: WorkspaceContext }
  | { ok: false; response: NextResponse }

/** The API path of the current request (set by the proxy), or null outside a request. */
async function requestPath(): Promise<string | null> {
  try {
    return (await headers()).get('x-pathname')
  } catch {
    return null
  }
}

/**
 * Route-handler guard: 401 when signed out, 403 below `minRole`, and 403
 * when the route belongs to a panel section closed for this agent.
 */
export async function requireWorkspace(minRole: WorkspaceRole = 'agent'): Promise<Guarded> {
  const { ctx, block } = await resolveWorkspaceContext()
  if (block) {
    const error = block.kind === 'account_deletion' ? 'Tu cuenta se está eliminando. Inicia sesión para cancelar la eliminación.' : 'Este negocio se está eliminando.'
    return { ok: false, response: NextResponse.json({ error, code: block.kind }, { status: 403 }) }
  }
  if (!ctx) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  if (!hasRole(ctx.role, minRole)) {
    // An agent given a setting (templates, tags, business setup...) may use
    // that setting's admin-only routes. Owner-only routes stay owner-only.
    const granted =
      minRole === 'admin' && ctx.role === 'agent' && !currentMcpActor() && manageApiAllowed(ctx.sections, (await requestPath()) ?? '')
    if (!granted) return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  // MCP tool calls run in-process under /api/mcp; their tools are filtered by section.
  if (ctx.role === 'agent' && !currentMcpActor()) {
    const path = await requestPath()
    if (path && (!apiAllowed(ctx.sections, path) || !settingApiAllowed(ctx.role, ctx.sections, path))) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden', code: 'section_closed' }, { status: 403 }) }
    }
  }
  return { ok: true, ctx }
}

export function workspaceCookieOptions() {
  return {
    path: '/',
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    httpOnly: false,
    maxAge: 60 * 60 * 24 * 365,
  }
}
