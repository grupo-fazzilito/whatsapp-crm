import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { Prisma } from '@/generated/prisma/client'
import { normalizeSections, sectionsInvalid } from '@/lib/workspace/sections'
import { requireWorkspace } from '@/lib/workspace/context'
import { hasRole, isUuid } from '@/lib/workspace/constants'
import { newInviteToken } from '@/lib/workspace/invitations'
import { isInboxScope } from '@/lib/inbox/scope'
import { sendEmail } from '@/lib/email/send'
import { publicOrigin } from '@/lib/site-origin'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const INVITATION_COLUMNS = { id: true, workspace_id: true, email: true, role: true, sections: true, inbox_scope: true, can_see_contact_data: true, expires_at: true, accepted_at: true, created_at: true } as const

export async function GET() {
  const g = await requireWorkspace('admin')
  if (!g.ok) return g.response
  try {
    const data = await g.ctx.db.workspace_invitations.findMany({
      where: { accepted_at: null },
      select: INVITATION_COLUMNS,
      orderBy: { created_at: 'desc' },
    })
    return NextResponse.json({ invitations: data })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
}

// POST {email, role, sections?, inbox_scope?, can_see_contact_data?} — creates (or refreshes) an
// invitation and emails the link. sections: what an agent may open (null/all = everything);
// inbox_scope: what an agent's inbox shows ('all' | 'assigned' | 'teams'), applied on accept.
export async function POST(req: NextRequest) {
  const g = await requireWorkspace('admin')
  if (!g.ok) return g.response
  const body = await req.json().catch(() => ({}))
  const email = String(body.email ?? '').trim().toLowerCase()
  const role = body.role === 'admin' ? 'admin' : 'agent'
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'El correo no es válido.' }, { status: 400 })
  const sectionsError = sectionsInvalid(body.sections)
  if (sectionsError) return NextResponse.json({ error: sectionsError }, { status: 400 })
  const sections = role === 'agent' ? normalizeSections(body.sections) : null
  if (body.inbox_scope !== undefined && body.inbox_scope !== null && !isInboxScope(body.inbox_scope)) {
    return NextResponse.json({ error: 'El alcance de la bandeja no es válido.' }, { status: 400 })
  }
  // Owners and admins always see every conversation.
  const inboxScope = role === 'agent' && isInboxScope(body.inbox_scope) ? body.inbox_scope : 'all'
  // Owners and admins always see customers' phone and email.
  const canSeeContactData = role !== 'agent' || body.can_see_contact_data !== false
  if (role === 'admin' && !hasRole(g.ctx.role, 'owner')) {
    return NextResponse.json({ error: 'Solo los propietarios pueden invitar administradores.' }, { status: 403 })
  }

  const db = g.ctx.db
  // Platform client: profiles are not per workspace.
  const existingProfile = await prisma.profiles
    .findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { user_id: true } })
    .catch(() => null)
  if (existingProfile) {
    const already = await db.workspace_members
      .findFirst({ where: { user_id: existingProfile.user_id }, select: { id: true } })
      .catch(() => null)
    if (already) return NextResponse.json({ error: 'Esa persona ya es miembro de este negocio.' }, { status: 400 })
  }

  // One pending invitation per email.
  await db.workspace_invitations
    .deleteMany({ where: { email: { equals: email, mode: 'insensitive' }, accepted_at: null } })
    .catch((err) => console.error('[invitations] cleanup failed:', err instanceof Error ? err.message : String(err)))

  const { token, hash } = newInviteToken()
  let inv
  try {
    inv = await db.workspace_invitations.create({
      data: { workspace_id: g.ctx.workspace.id, email, role, sections: sections ?? Prisma.DbNull, inbox_scope: inboxScope, can_see_contact_data: canSeeContactData, token_hash: hash, invited_by: g.ctx.user.id },
      select: INVITATION_COLUMNS,
    })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }

  const origin = publicOrigin(req)
  const link = `${origin}/invite/${token}`
  const es = g.ctx.workspace.locale === 'es'
  const subject = es
    ? `Te invitaron a ${g.ctx.workspace.name} en Whasalia`
    : `You're invited to ${g.ctx.workspace.name} on Whasalia`
  const text = es
    ? `Te invitaron a unirte a ${g.ctx.workspace.name}. Acepta la invitación aquí (vence en 7 días):\n${link}`
    : `You've been invited to join ${g.ctx.workspace.name}. Accept here (expires in 7 days):\n${link}`

  let delivered = false
  try {
    delivered = (await sendEmail({ to: email, subject, text })).delivered
  } catch (err) {
    console.error('[invitations] email failed:', err)
  }

  // Without SMTP the admin can copy the link from the response.
  return NextResponse.json({ invitation: inv, delivered, link: delivered ? undefined : link })
}

export async function DELETE(req: NextRequest) {
  const g = await requireWorkspace('admin')
  if (!g.ok) return g.response
  const id = req.nextUrl.searchParams.get('id')
  if (!isUuid(id)) return NextResponse.json({ error: 'La invitación no es válida.' }, { status: 400 })
  try {
    await g.ctx.db.workspace_invitations.deleteMany({ where: { id } })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
