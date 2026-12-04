import { NextResponse } from 'next/server'
import { maskDeep } from '@/lib/contacts/mask'
import { requireWorkspace } from '@/lib/workspace/context'
import { MergeError, mergeContacts, mergePreview, parseChoices } from '@/lib/crm/merge'
import { mayMergeContacts } from '@/lib/crm/merge-shared'

// «Unir con otro contacto». [id] is the contact that stays (target); the
// other one (source) is merged into it and deleted. Admins, and members with
// the Contacts section open.

function fail(err: unknown) {
  if (err instanceof MergeError) {
    return NextResponse.json({ error: err.code }, { status: err.code === 'not_found' ? 404 : 400 })
  }
  return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
}

/** GET /api/crm/contacts/[id]/merge?source=<id> → { preview } (both contacts side by side). */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  if (!mayMergeContacts(guard.ctx.role, guard.ctx.sections)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await ctx.params
  const source = new URL(request.url).searchParams.get('source') ?? ''
  try {
    const preview = await mergePreview(guard.ctx.workspace.id, id, source)
    // Without the contact-data permission, phone and email go out masked.
    return NextResponse.json({ preview: guard.ctx.contactData ? preview : maskDeep(preview, null) })
  } catch (err) {
    return fail(err)
  }
}

/**
 * POST /api/crm/contacts/[id]/merge { source_id, fields?: { name: 'source'|'target', ... },
 * custom_values?: { <custom_field_id>: 'source'|'target' } } → { contact, moved }
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  if (!mayMergeContacts(guard.ctx.role, guard.ctx.sections)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await ctx.params
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body.source_id !== 'string') return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const choices = parseChoices({ fields: body.fields, custom_values: body.custom_values })
  if (!choices) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  try {
    const result = await mergeContacts(guard.ctx.workspace.id, { targetId: id, sourceId: body.source_id, choices, actorUserId: guard.ctx.user.id })
    return NextResponse.json(guard.ctx.contactData ? result : maskDeep(result, null))
  } catch (err) {
    return fail(err)
  }
}
