import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { isPreset, resolveRange } from '@/lib/reports/range'
import { originReport } from '@/lib/origin/server'

/**
 * GET /api/reports/origin?preset=&from=&to=&channel= → "Origen de clientes":
 * contacts created in the period by first touch (ad, post, campaign link,
 * other, organic), channel, ad and link, with orders, won deals and revenue.
 * Admins; every plan.
 */
export async function GET(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { workspace, db } = guard.ctx
  const url = new URL(request.url)
  const q = (k: string) => url.searchParams.get(k)
  const preset = q('preset') ?? '7d'
  if (!isPreset(preset)) return NextResponse.json({ error: 'invalid_range' }, { status: 400 })
  const range = resolveRange(preset, workspace.timezone, new Date(), { from: q('from'), to: q('to') })
  if (!range) return NextResponse.json({ error: 'invalid_range' }, { status: 400 })
  const channel = q('channel')
  if (channel) {
    if (!isUuid(channel) || !(await db.channels.findFirst({ where: { id: channel }, select: { id: true } }))) {
      return NextResponse.json({ error: 'invalid_filter' }, { status: 400 })
    }
  }
  try {
    const report = await originReport(workspace.id, { from: range.from, to: range.to, channelId: channel })
    return NextResponse.json({ report, currency: workspace.currency }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[reports/origin] failed:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
