import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { publicOrigin } from '@/lib/site-origin'
import { createCampaignLink, linkChannel, listCampaignLinks, parseLinkInput } from '@/lib/origin/links'
import { isCampaignChannel } from '@/lib/origin/model'

/**
 * GET  /api/reports/campaign-links → { links, channels } with clicks, chats, contacts,
 *      orders, won deals and revenue (all time). Admins (every plan).
 * POST /api/reports/campaign-links { name, channel_id, message? } → { link }
 */
export async function GET(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  try {
    return NextResponse.json(await listCampaignLinks(db, workspace.id, publicOrigin(request)), { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[campaign-links] list failed:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace, user } = guard.ctx
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const parsed = parseLinkInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { name, channel_id, message } = parsed.value
  if (!isUuid(channel_id!)) return NextResponse.json({ error: 'channel_required' }, { status: 400 })
  const channel = await linkChannel(db, channel_id!)
  if (!channel || !isCampaignChannel(channel.type)) return NextResponse.json({ error: 'channel_required' }, { status: 400 })
  try {
    const created = await createCampaignLink(db, workspace.id, user.id, { name: name!, channel_id: channel.id, channel_type: channel.type, message: message ?? null })
    const { links } = await listCampaignLinks(db, workspace.id, publicOrigin(request))
    return NextResponse.json({ link: links.find((l) => l.id === created.id) ?? null }, { status: 201 })
  } catch (err) {
    console.error('[campaign-links] create failed:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
