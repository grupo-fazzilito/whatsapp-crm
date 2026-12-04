import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { Prisma } from '@/generated/prisma/client'
import type { TenantDb } from '@/lib/db/tenant'
import { requireWorkspace } from '@/lib/workspace/context'
import { hasRole, isUuid, type WorkspaceRole } from '@/lib/workspace/constants'
import { effectiveSections, normalizeSections, sectionsInvalid } from '@/lib/workspace/sections'
import { effectiveInboxScope, isInboxScope } from '@/lib/inbox/scope'

const ROLES: WorkspaceRole[] = ['owner', 'admin', 'agent']

// GET — members of the active workspace with their profile.
export async function GET() {
  const g = await requireWorkspace('agent')
  if (!g.ok) return g.response
  let members
  try {
    members = await g.ctx.db.workspace_members.findMany({
      select: { id: true, workspace_id: true, user_id: true, role: true, status: true, sections: true, inbox_scope: true, can_see_contact_data: true, created_at: true },
      orderBy: { created_at: 'asc' },
    })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }

  const ids = members.map((m) => m.user_id)
  // Platform client: profiles of this workspace's members only.
  const profiles = ids.length
    ? await prisma.profiles
        .findMany({ where: { user_id: { in: ids } }, select: { user_id: true, full_name: true, email: true, avatar_url: true } })
        .catch(() => [])
    : []
  const byUser = new Map((profiles ?? []).map((p) => [p.user_id, p]))

  return NextResponse.json({
    members: (members ?? []).map((m) => ({
      ...m,
      sections: effectiveSections(m.role as WorkspaceRole, m.sections),
      inbox_scope: effectiveInboxScope(m.role, m.inbox_scope),
      can_see_contact_data: m.role !== 'agent' || m.can_see_contact_data,
      profile: byUser.get(m.user_id) ?? null,
    })),
    me: { user_id: g.ctx.user.id, role: g.ctx.role },
  })
}

async function ownerCount(db: TenantDb) {
  return db.workspace_members.count({ where: { role: 'owner', status: 'active' } }).catch(() => 0)
}

// PATCH {memberId, role?, status?, sections?} — admins manage agents; only
// owners grant or revoke owner/admin. The last owner can't be demoted.
// status 'disabled' deactivates: they lose access to this business (web,
// app, MCP), keep their history, and their open chats are unassigned;
// 'active' reactivates. Nobody deactivates themselves.
// sections: the panel sections an agent may open (null or all = everything).
// inbox_scope: what an agent's inbox shows ('all' | 'assigned' | 'teams').
// can_see_contact_data: whether an agent sees customers' phone and email.
export async function PATCH(req: NextRequest) {
  const g = await requireWorkspace('admin')
  if (!g.ok) return g.response
  const { memberId, role, status, sections, inbox_scope, can_see_contact_data } = await req.json().catch(() => ({}))
  if (can_see_contact_data !== undefined && typeof can_see_contact_data !== 'boolean') return NextResponse.json({ error: 'El permiso de datos de contacto no es válido.' }, { status: 400 })
  if (inbox_scope !== undefined && !isInboxScope(inbox_scope)) return NextResponse.json({ error: 'El alcance de la bandeja no es válido.' }, { status: 400 })
  if (!isUuid(memberId)) return NextResponse.json({ error: 'El miembro no es válido.' }, { status: 400 })
  if (role !== undefined && !ROLES.includes(role)) return NextResponse.json({ error: 'El rol no es válido.' }, { status: 400 })
  if (status !== undefined && !['active', 'disabled'].includes(status)) {
    return NextResponse.json({ error: 'El estado no es válido.' }, { status: 400 })
  }
  const sectionsError = sectionsInvalid(sections)
  if (sectionsError) return NextResponse.json({ error: sectionsError }, { status: 400 })

  const db = g.ctx.db
  const target = await db.workspace_members
    .findFirst({ where: { id: memberId }, select: { id: true, user_id: true, role: true, status: true } })
    .catch(() => null)
  if (!target) return NextResponse.json({ error: 'No encontramos a ese miembro.' }, { status: 404 })

  if (status === 'disabled' && target.user_id === g.ctx.user.id) {
    return NextResponse.json({ error: 'No puedes desactivarte a ti mismo.' }, { status: 400 })
  }
  const touchesPrivileged = target.role !== 'agent' || (role && role !== 'agent')
  if (touchesPrivileged && !hasRole(g.ctx.role, 'owner')) {
    return NextResponse.json({ error: 'Solo los propietarios pueden cambiar a administradores o propietarios.' }, { status: 403 })
  }
  const losesOwner = target.role === 'owner' && ((role && role !== 'owner') || status === 'disabled')
  if (losesOwner && (await ownerCount(g.ctx.db)) <= 1) {
    return NextResponse.json({ error: 'El negocio necesita al menos un propietario.' }, { status: 400 })
  }

  try {
    await db.workspace_members.updateMany({
      where: { id: memberId },
      data: {
        ...(role ? { role } : {}),
        ...(status ? { status } : {}),
        // Owners and admins see everything: their list is cleared.
        ...(sections !== undefined || (role && role !== 'agent')
          ? { sections: (role ?? target.role) === 'agent' ? (normalizeSections(sections) ?? Prisma.DbNull) : Prisma.DbNull }
          : {}),
        // Owners and admins always see every conversation.
        ...(inbox_scope !== undefined || (role && role !== 'agent')
          ? { inbox_scope: (role ?? target.role) === 'agent' ? (inbox_scope ?? undefined) : 'all' }
          : {}),
        // Owners and admins always see customers' phone and email.
        ...(can_see_contact_data !== undefined || (role && role !== 'agent')
          ? { can_see_contact_data: (role ?? target.role) === 'agent' ? (can_see_contact_data ?? undefined) : true }
          : {}),
      },
    })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
  // Deactivated: their open chats go back to the queue (closed ones keep them, for history and reports).
  if (status === 'disabled' && target.status !== 'disabled') {
    await db.conversations
      .updateMany({ where: { assigned_agent_id: target.user_id, status: { not: 'closed' } }, data: { assigned_agent_id: null } })
      .catch((err) => console.error('[members] unassign failed:', err instanceof Error ? err.message : String(err)))
  }
  return NextResponse.json({ ok: true })
}

// DELETE ?id= — remove a member (or leave, when it's yourself).
export async function DELETE(req: NextRequest) {
  const g = await requireWorkspace('agent')
  if (!g.ok) return g.response
  const memberId = req.nextUrl.searchParams.get('id')
  if (!isUuid(memberId)) return NextResponse.json({ error: 'El miembro no es válido.' }, { status: 400 })

  const db = g.ctx.db
  const target = await db.workspace_members
    .findFirst({ where: { id: memberId }, select: { id: true, user_id: true, role: true } })
    .catch(() => null)
  if (!target) return NextResponse.json({ error: 'No encontramos a ese miembro.' }, { status: 404 })

  const isSelf = target.user_id === g.ctx.user.id
  if (!isSelf) {
    if (!hasRole(g.ctx.role, 'admin')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    if (target.role !== 'agent' && !hasRole(g.ctx.role, 'owner')) {
      return NextResponse.json({ error: 'Solo los propietarios pueden quitar a administradores o propietarios.' }, { status: 403 })
    }
  }
  if (target.role === 'owner' && (await ownerCount(g.ctx.db)) <= 1) {
    return NextResponse.json({ error: 'El negocio necesita al menos un propietario.' }, { status: 400 })
  }

  // Unassign their open conversations so nothing is stranded.
  await db.conversations
    .updateMany({ where: { assigned_agent_id: target.user_id }, data: { assigned_agent_id: null } })
    .catch((err) => console.error('[members] unassign failed:', err instanceof Error ? err.message : String(err)))

  try {
    await db.workspace_members.deleteMany({ where: { id: memberId } })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
