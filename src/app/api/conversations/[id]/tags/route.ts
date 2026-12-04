import { NextResponse } from 'next/server'
import { TAGS_FORBIDDEN, canManageTags } from '@/lib/workspace/sections'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { recordEvent } from '@/lib/inbox/server'
import { isPrismaError } from '@/lib/db/errors'
import { addContactTags, emitTagAdded } from '@/lib/automations/events'

const COLOR_RE = /^#[0-9a-f]{6}$/i

/**
 * POST /api/conversations/[id]/tags
 *   { tag_id }                → apply an existing workspace tag (any member)
 *   { name, color? }          → create the tag first (canManageTags), then apply
 * → { conversation_tag: {id, tag_id}, tag }
 *
 * DELETE /api/conversations/[id]/tags?tag_id=<uuid> → { ok: true }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace, role, sections } = guard.ctx

  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'La conversación no es válida.' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'La solicitud no es válida.' }, { status: 400 })

  const conv = await db.conversations.findFirst({ select: { id: true, contact_id: true }, where: { id, workspace_id: workspace.id } })
  if (!conv) return NextResponse.json({ error: 'No encontramos la conversación.' }, { status: 404 })

  let tag: { id: string; name: string; color: string } | null = null
  if (typeof body.tag_id === 'string') {
    if (!isUuid(body.tag_id)) return NextResponse.json({ error: 'La etiqueta no es válida.' }, { status: 400 })
    const data = await db.tags.findFirst({ select: { id: true, name: true, color: true }, where: { id: body.tag_id, workspace_id: workspace.id } })
    if (!data) return NextResponse.json({ error: 'No encontramos la etiqueta.' }, { status: 404 })
    tag = data
  } else if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 50)
    if (!name) return NextResponse.json({ error: 'Escribe el nombre de la etiqueta.' }, { status: 400 })
    const color = typeof body.color === 'string' && COLOR_RE.test(body.color) ? body.color : '#3b82f6'
    // Reuse a tag with the same name instead of duplicating it.
    const existing = await db.tags.findFirst({
      select: { id: true, name: true, color: true },
      where: { workspace_id: workspace.id, name: { equals: name, mode: 'insensitive' } },
    })
    if (existing) {
      tag = existing
    } else if (!canManageTags(role, sections)) {
      return NextResponse.json({ error: TAGS_FORBIDDEN }, { status: 403 })
    } else {
      try {
        tag = await db.tags.create({
          data: { workspace_id: workspace.id, user_id: user.id, name, color },
          select: { id: true, name: true, color: true },
        })
      } catch (error) {
        console.error('[conversation tags] tag create failed:', error instanceof Error ? error.message : error)
        return NextResponse.json({ error: 'No se pudo crear la etiqueta.' }, { status: 500 })
      }
    }
  } else {
    return NextResponse.json({ error: 'tag_id or name is required' }, { status: 400 })
  }

  // A chat's tags are its customer's tags too (CRM, broadcasts, automations read those).
  const contactTagged = conv.contact_id
    ? (await addContactTags({ workspaceId: workspace.id, contactId: conv.contact_id, tagIds: [tag!.id], emit: false })).length > 0
    : false
  // tag_added fires once, whether the tag was new on the contact, the chat or both.
  const fire = () => void emitTagAdded({ workspaceId: workspace.id, contactId: conv.contact_id, tagId: tag!.id, conversationId: id })

  const existingLink = await db.conversation_tags.findFirst({ select: { id: true, tag_id: true }, where: { conversation_id: id, tag_id: tag!.id } })
  if (existingLink) {
    if (contactTagged) fire()
    return NextResponse.json({ conversation_tag: existingLink, tag })
  }

  let link: { id: string; tag_id: string }
  try {
    link = await db.conversation_tags.create({
      data: { workspace_id: workspace.id, conversation_id: id, tag_id: tag!.id, created_by: user.id },
      select: { id: true, tag_id: true },
    })
  } catch (error) {
    if (contactTagged) fire()
    if (isPrismaError(error, 'P2002')) {
      const raced = await db.conversation_tags.findFirst({ select: { id: true, tag_id: true }, where: { conversation_id: id, tag_id: tag!.id } })
      if (raced) return NextResponse.json({ conversation_tag: raced, tag })
    }
    console.error('[conversation tags] apply failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No se pudo poner la etiqueta.' }, { status: 500 })
  }
  fire()

  await recordEvent({
    workspaceId: workspace.id,
    conversationId: id,
    type: 'tag_added',
    fromUser: user.id,
    data: { tag_id: tag!.id, tag_name: tag!.name, color: tag!.color },
  })
  return NextResponse.json({ conversation_tag: link, tag })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx

  const { id } = await params
  const tagId = new URL(request.url).searchParams.get('tag_id')
  if (!isUuid(id) || !isUuid(tagId)) return NextResponse.json({ error: 'El identificador no es válido.' }, { status: 400 })

  let removed: number
  try {
    removed = (await db.conversation_tags.deleteMany({ where: { conversation_id: id, tag_id: tagId, workspace_id: workspace.id } })).count
  } catch (error) {
    console.error('[conversation tags] remove failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No se pudo quitar la etiqueta.' }, { status: 500 })
  }
  // Taken off the chat = taken off the customer.
  const conv = await db.conversations.findFirst({ select: { contact_id: true }, where: { id } })
  if (conv?.contact_id) await db.contact_tags.deleteMany({ where: { contact_id: conv.contact_id, tag_id: tagId } })
  if (removed) {
    const tag = await db.tags.findFirst({ select: { name: true, color: true }, where: { id: tagId } })
    await recordEvent({
      workspaceId: workspace.id,
      conversationId: id,
      type: 'tag_removed',
      fromUser: user.id,
      data: { tag_id: tagId, tag_name: tag?.name ?? null, color: tag?.color ?? null },
    })
  }
  return NextResponse.json({ ok: true })
}
