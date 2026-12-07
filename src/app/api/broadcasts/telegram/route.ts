import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { parseOriginFilter } from '@/lib/broadcasts/audience-model'
import { parseTelegramMessage, telegramMessageIssues } from '@/lib/broadcasts/telegram-model'
import { createTelegramBroadcast, telegramBots } from '@/lib/broadcasts/telegram'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'

/** GET (members) → { bots }: the workspace's Telegram bots that can broadcast (personal accounts left out). */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  return NextResponse.json({ bots: await telegramBots(guard.ctx.workspace.id) })
}

/**
 * POST { channel_id, name, message: { text, image_url? }, tag_ids?, origin?, scheduled_at? } (admins)
 * → 201 { id, recipients }. Free text from the bot to everyone who wrote to it (no Whasalia credits).
 */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { user, workspace } = guard.ctx
  const limit = checkRateLimit(`broadcast:${user.id}`, RATE_LIMITS.broadcast)
  if (!limit.success) return rateLimitResponse(limit)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const channelId = typeof body?.channel_id === 'string' && isUuid(body.channel_id) ? body.channel_id : null
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : ''
  const message = parseTelegramMessage(body?.message)
  if (!channelId || !name || !message) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const issues = telegramMessageIssues(message)
  if (issues.length) return NextResponse.json({ error: 'issues', issues }, { status: 400 })
  const tagIds = Array.isArray(body?.tag_ids) ? body.tag_ids.filter((x): x is string => typeof x === 'string' && isUuid(x)).slice(0, 100) : []
  let scheduledAt: Date | null = null
  if (body?.scheduled_at) {
    scheduledAt = new Date(String(body.scheduled_at))
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() > Date.now() + 30 * 86_400_000) return NextResponse.json({ error: 'invalid_date' }, { status: 400 })
  }
  const r = await createTelegramBroadcast(workspace.id, user.id, { channelId, name, message, audience: { tagIds, origin: parseOriginFilter(body?.origin) }, scheduledAt })
  if (!r.ok && r.error === 'broadcast_limit') return NextResponse.json({ error: r.error, ...r.quota }, { status: 402 })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === 'not_found' ? 404 : r.error === 'empty' ? 400 : 409 })
  return NextResponse.json({ id: r.id, recipients: r.recipients }, { status: 201 })
}
