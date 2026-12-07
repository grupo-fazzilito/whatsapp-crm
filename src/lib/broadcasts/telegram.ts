import 'server-only'
import { after } from 'next/server'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { isPaused, loadChannel } from '@/lib/channels/store'
import { businessConnectionId } from '@/lib/channels/adapters/telegram'
import type { OutboundContent } from '@/lib/channels/types'
import { sendMessage } from '@/lib/messaging/send'
import { broadcastQuota, type BroadcastQuota } from './free-limit'
import type { OriginFilter } from './audience-model'
import { contactIdsWithOrigin } from './origin-audience'
import {
  TG_MIN_GAP_MS,
  TG_RATE_PER_SECOND,
  isBlockedError,
  retryAfterSeconds,
  throttled,
  type TelegramBroadcastMessage,
  type ThrottleClock,
} from './telegram-model'

// Telegram broadcasts: free text (+ optional image) from the business's bot
// to the people who already wrote to it. Only the bot's own chats: a
// "Telegram · personal account" (Telegram Business) channel never takes
// part — Telegram lets a bot write on behalf of the account only in chats
// active in the last 24 hours, and a mass send from a personal account can
// get it restricted. Same queue as Messenger broadcasts: recipients are
// stored pending, sent in throttled slices (after the request, then by the
// cron) and counted in the free plan's monthly limit. No Whasalia credits.

export const TELEGRAM_KIND = 'telegram_text'

export interface TelegramBot {
  id: string
  name: string
  handle: string | null
  /** Paused in Canales, or switched off by the free plan: it can't broadcast. */
  paused: boolean
}

type ChannelLike = { status?: string | null; settings?: unknown }

function botUsable(c: ChannelLike): boolean {
  const settings = (c.settings ?? {}) as Record<string, unknown>
  return !isPaused(c) && settings.plan_disabled !== true
}

/** The workspace's Telegram bots (personal-account channels left out). */
export async function telegramBots(workspaceId: string): Promise<TelegramBot[]> {
  const rows = await tenantDb(workspaceId).channels.findMany({
    where: { type: 'telegram' },
    select: { id: true, name: true, display_handle: true, status: true, settings: true },
    orderBy: { created_at: 'asc' },
  })
  return rows
    .filter((c) => !businessConnectionId(c.settings as Record<string, unknown>))
    .map((c) => ({ id: c.id, name: c.name, handle: c.display_handle, paused: !botUsable(c) }))
}

async function usableBot(workspaceId: string, channelId: string) {
  const c = await tenantDb(workspaceId).channels.findFirst({ where: { id: channelId, type: 'telegram' }, select: { id: true, status: true, settings: true } })
  if (!c || businessConnectionId(c.settings as Record<string, unknown>)) return { ok: false as const, error: 'not_found' as const }
  if (!botUsable(c)) return { ok: false as const, error: 'paused' as const }
  return { ok: true as const }
}

export interface TelegramAudience {
  tagIds: string[]
  origin?: OriginFilter | null
}

export interface TelegramAudienceRows {
  /** One per person: the chat with the bot their broadcast goes through. */
  ready: { contact_id: string; conversation_id: string }[]
  /** Blocked the bot (Telegram said so on an earlier send). */
  blocked: number
  /** Got another Telegram broadcast from this bot in the last 24 hours. */
  tooSoon: number
}

/**
 * Who a Telegram broadcast from `channelId` reaches: contacts with a chat
 * on that bot where they wrote at least once (only someone who started the
 * bot can get its messages), filtered by tags and origin like the others.
 */
export async function telegramAudience(workspaceId: string, channelId: string, a: TelegramAudience, now = new Date()): Promise<TelegramAudienceRows> {
  const db = tenantDb(workspaceId)
  let contactIds: string[] | null = null
  if (a.tagIds.length) {
    contactIds = [...new Set((await db.contact_tags.findMany({ where: { tag_id: { in: a.tagIds } }, select: { contact_id: true } })).map((r) => r.contact_id))]
  }
  if (a.origin) {
    const fromOrigin = new Set(await contactIdsWithOrigin(workspaceId, a.origin))
    contactIds = contactIds ? contactIds.filter((id) => fromOrigin.has(id)) : [...fromOrigin]
  }
  const convs = await db.conversations.findMany({
    where: { channel_id: channelId, last_customer_message_at: { not: null }, ...(contactIds ? { contact_id: { in: contactIds } } : {}) },
    select: { id: true, contact_id: true, customer_blocked_at: true },
    // Latest chat first: it is the one a broadcast goes through.
    orderBy: { last_customer_message_at: 'desc' },
    take: 100_000,
  })
  const latest = new Map<string, (typeof convs)[number]>()
  for (const c of convs) if (!latest.has(c.contact_id)) latest.set(c.contact_id, c)

  const recent = await db.broadcast_recipients.findMany({
    where: {
      status: { notIn: ['failed', 'pending'] },
      sent_at: { gt: new Date(now.getTime() - TG_MIN_GAP_MS) },
      broadcasts: { kind: TELEGRAM_KIND, channel_id: channelId },
    },
    select: { contact_id: true },
  })
  const recentIds = new Set(recent.map((r) => r.contact_id))

  const out: TelegramAudienceRows = { ready: [], blocked: 0, tooSoon: 0 }
  for (const c of latest.values()) {
    if (c.customer_blocked_at) out.blocked++
    else if (recentIds.has(c.contact_id)) out.tooSoon++
    else out.ready.push({ contact_id: c.contact_id, conversation_id: c.id })
  }
  return out
}

export type TelegramAudienceCount = { ready: number; blocked: number; too_soon: number }

export async function telegramAudienceCount(workspaceId: string, channelId: string, a: TelegramAudience): Promise<TelegramAudienceCount | null> {
  const bot = await usableBot(workspaceId, channelId)
  if (!bot.ok && bot.error === 'not_found') return null
  const r = await telegramAudience(workspaceId, channelId, a)
  return { ready: r.ready.length, blocked: r.blocked, too_soon: r.tooSoon }
}

export type CreateTelegramResult =
  | { ok: true; id: string; recipients: number }
  | { ok: false; error: 'not_found' | 'paused' | 'empty' }
  | { ok: false; error: 'broadcast_limit'; quota: BroadcastQuota }

export async function createTelegramBroadcast(
  workspaceId: string,
  userId: string,
  input: { channelId: string; name: string; message: TelegramBroadcastMessage; audience: TelegramAudience; scheduledAt: Date | null },
): Promise<CreateTelegramResult> {
  const bot = await usableBot(workspaceId, input.channelId)
  if (!bot.ok) return bot
  const { ready } = await telegramAudience(workspaceId, input.channelId, input.audience)
  if (!ready.length) return { ok: false, error: 'empty' }
  // Free plan: monthly recipient limit, shared with WhatsApp and Messenger.
  const quota = await broadcastQuota(workspaceId)
  if (quota.remaining !== null && ready.length > quota.remaining) return { ok: false, error: 'broadcast_limit', quota }
  const db = tenantDb(workspaceId)
  const scheduled = input.scheduledAt && input.scheduledAt.getTime() > Date.now() + 60_000 ? input.scheduledAt : null
  const b = await db.broadcasts.create({
    data: {
      workspace_id: workspaceId,
      user_id: userId,
      name: input.name,
      kind: TELEGRAM_KIND,
      template_name: TELEGRAM_KIND,
      template_language: '',
      message: input.message as unknown as Prisma.InputJsonValue,
      audience_filter: { channel: 'telegram', tagIds: input.audience.tagIds, origin: input.audience.origin ?? undefined } as Prisma.InputJsonValue,
      channel_id: input.channelId,
      scheduled_at: scheduled ?? new Date(),
      status: 'scheduled',
      total_recipients: ready.length,
    },
    select: { id: true },
  })
  for (let i = 0; i < ready.length; i += 1000) {
    await db.broadcast_recipients.createMany({
      data: ready.slice(i, i + 1000).map((r) => ({ workspace_id: workspaceId, broadcast_id: b.id, contact_id: r.contact_id, status: 'pending' })),
    })
  }
  if (!scheduled) kickTelegramBroadcast(workspaceId, b.id)
  return { ok: true, id: b.id, recipients: ready.length }
}

// One broadcast at a time per bot, so the per-bot rate holds.
const runningBots = new Set<string>()
/** People per run (~1 minute at the rate); the cron picks up the rest. */
const PER_RUN = TG_RATE_PER_SECOND * 60

function outbound(m: TelegramBroadcastMessage): OutboundContent {
  return m.image_url ? { type: 'media', mediaType: 'image', url: m.image_url, caption: m.text } : { type: 'text', text: m.text }
}

/** Sends the pending recipients of one Telegram broadcast (a slice per run). Never throws. */
export async function processTelegramBroadcast(workspaceId: string, id: string, clock?: ThrottleClock): Promise<void> {
  const db = tenantDb(workspaceId)
  const row = await db.broadcasts.findFirst({ where: { id, kind: TELEGRAM_KIND }, select: { channel_id: true } }).catch(() => null)
  const lock = row?.channel_id ?? id
  if (!row || runningBots.has(lock)) return
  runningBots.add(lock)
  try {
    await processOne(workspaceId, id, clock)
  } catch (err) {
    console.error('[telegram-broadcast] failed:', err instanceof Error ? err.message : err)
  } finally {
    runningBots.delete(lock)
  }
}

async function processOne(workspaceId: string, id: string, clock?: ThrottleClock): Promise<void> {
  const db = tenantDb(workspaceId)
  const now = new Date()
  const claimed = await db.broadcasts.updateMany({
    where: { id, kind: TELEGRAM_KIND, OR: [{ status: 'scheduled', scheduled_at: { lte: now } }, { status: 'sending' }] },
    data: { status: 'sending', updated_at: now },
  })
  if (!claimed.count) return
  const b = await db.broadcasts.findFirst({ where: { id }, select: { message: true, channel_id: true, user_id: true } })
  const fail = async (message: string) => {
    await db.broadcast_recipients.updateMany({ where: { broadcast_id: id, status: 'pending' }, data: { status: 'failed', error_message: message } })
    await refreshCounts(workspaceId, id, null)
  }
  const channel = b?.channel_id ? await loadChannel(workspaceId, b.channel_id) : null
  if (!b || !channel || businessConnectionId(channel.settings as Record<string, unknown>)) return fail('not_connected')
  // Paused (or switched off by the free plan) while sending: the rest doesn't go out.
  if (!botUsable(channel)) return fail('paused')
  const content = outbound(b.message as unknown as TelegramBroadcastMessage)

  const pending = await db.broadcast_recipients.findMany({
    where: { broadcast_id: id, status: 'pending' },
    select: { id: true, contact_id: true },
    take: PER_RUN,
  })
  await throttled(
    pending,
    TG_RATE_PER_SECOND,
    async (r) => {
      const mark = (data: Prisma.broadcast_recipientsUncheckedUpdateManyInput) => db.broadcast_recipients.updateMany({ where: { id: r.id }, data })
      const conv = r.contact_id
        ? await db.conversations.findFirst({
            where: { contact_id: r.contact_id, channel_id: channel.id, last_customer_message_at: { not: null } },
            select: { id: true, customer_blocked_at: true },
            orderBy: { last_customer_message_at: 'desc' },
          })
        : null
      if (!conv) {
        await mark({ status: 'failed', error_message: 'no_chat' })
        return 'ok'
      }
      if (conv.customer_blocked_at) {
        await mark({ status: 'failed', error_message: 'blocked' })
        return 'ok'
      }
      const res = await sendMessage({
        workspaceId,
        conversationId: conv.id,
        content,
        sender: { type: 'agent', userId: b.user_id },
        metadata: { source: 'broadcast', broadcast_id: id },
      })
      if (res.status !== 'failed') {
        await mark({ status: 'sent', sent_at: new Date() })
        return 'ok'
      }
      // Telegram asks to slow down: this one stays pending (without a failed
      // message in the chat) and the run stops; the cron resumes it.
      if (retryAfterSeconds(res.error) !== null) {
        await db.messages.deleteMany({ where: { id: res.messageId } })
        return 'stop'
      }
      if (isBlockedError(res.error)) {
        await db.conversations.updateMany({ where: { id: conv.id }, data: { customer_blocked_at: new Date() } })
        await mark({ status: 'failed', error_message: 'blocked' })
        return 'ok'
      }
      await mark({ status: 'failed', error_message: (res.error ?? 'failed').slice(0, 300) })
      return 'ok'
    },
    clock,
  )
  const left = await db.broadcast_recipients.count({ where: { broadcast_id: id, status: 'pending' } })
  await refreshCounts(workspaceId, id, left ? 'sending' : null)
}

async function refreshCounts(workspaceId: string, id: string, status: 'sending' | null) {
  const db = tenantDb(workspaceId)
  const groups = await db.broadcast_recipients.groupBy({ by: ['status'], where: { broadcast_id: id }, _count: { _all: true } })
  const n = (s: string) => groups.find((g) => g.status === s)?._count._all ?? 0
  const sent = n('sent') + n('delivered') + n('read') + n('replied')
  const failed = n('failed')
  await db.broadcasts.updateMany({
    where: { id },
    data: { sent_count: sent, failed_count: failed, status: status ?? (sent ? 'sent' : 'failed'), updated_at: new Date() },
  })
}

export function kickTelegramBroadcast(workspaceId: string, id: string): void {
  try {
    after(() => processTelegramBroadcast(workspaceId, id))
  } catch {
    void processTelegramBroadcast(workspaceId, id)
  }
}

/** Cron: scheduled Telegram broadcasts that are due, and those still sending. */
export async function runTelegramBroadcasts(): Promise<{ broadcasts: number }> {
  const due = await prisma.broadcasts
    .findMany({
      where: { kind: TELEGRAM_KIND, OR: [{ status: 'scheduled', scheduled_at: { lte: new Date() } }, { status: 'sending' }] },
      select: { id: true, workspace_id: true },
      take: 20,
    })
    .catch(() => [])
  // Each runs after the cron answers (a slice takes up to a minute); one per bot at a time.
  for (const b of due) kickTelegramBroadcast(b.workspace_id, b.id)
  return { broadcasts: due.length }
}
