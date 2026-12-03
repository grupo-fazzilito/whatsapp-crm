import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { linkChannel, parseLinkInput } from '@/lib/origin/links'

/**
 * PATCH  /api/reports/campaign-links/[id] { name?, channel_id?, message? } → { ok }
 *        (the code never changes: printed flyers keep working)
 * DELETE /api/reports/campaign-links/[id] → { ok }; past arrivals keep their data.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { db } = guard.ctx
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const parsed = parseLinkInput(body, true)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const data: Record<string, unknown> = { updated_at: new Date() }
  if (parsed.value.name !== undefined) data.name = parsed.value.name
  if (parsed.value.message !== undefined) data.message = parsed.value.message
  if (parsed.value.channel_id !== undefined) {
    const channel = isUuid(parsed.value.channel_id) ? await linkChannel(db, parsed.value.channel_id) : null
    if (!channel) return NextResponse.json({ error: 'channel_required' }, { status: 400 })
    data.channel_id = channel.id
    data.channel_type = channel.type
  }
  const { count } = await db.campaign_links.updateMany({ where: { id }, data })
  if (!count) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { count } = await guard.ctx.db.campaign_links.deleteMany({ where: { id } })
  if (!count) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
