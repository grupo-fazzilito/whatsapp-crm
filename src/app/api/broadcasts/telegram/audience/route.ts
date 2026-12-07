import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { parseOriginFilter } from '@/lib/broadcasts/audience-model'
import { telegramAudienceCount } from '@/lib/broadcasts/telegram'

/** POST { channel_id, tag_ids?, origin? } (admins) → { ready, blocked, too_soon }: who a Telegram broadcast would reach now. */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { channel_id?: unknown; tag_ids?: unknown; origin?: unknown } | null
  const channelId = typeof body?.channel_id === 'string' && isUuid(body.channel_id) ? body.channel_id : null
  if (!channelId) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const tagIds = Array.isArray(body?.tag_ids) ? body.tag_ids.filter((x): x is string => typeof x === 'string' && isUuid(x)).slice(0, 100) : []
  const count = await telegramAudienceCount(guard.ctx.workspace.id, channelId, { tagIds, origin: parseOriginFilter(body?.origin) })
  if (!count) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json(count)
}
