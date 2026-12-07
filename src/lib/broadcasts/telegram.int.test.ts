// Telegram broadcasts against a real PostgreSQL: audience, free plan limit,
// paused bots, throttled sending and blocked chats.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/broadcasts/telegram.int.test.ts
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/server', () => ({ after: () => {} }))

// Telegram's answers per conversation (the real adapter is tested on its own).
const answers = new Map<string, { status: 'sent' | 'failed'; error?: string }>()
const sendMessage = vi.fn(async (input: { workspaceId: string; conversationId: string }) => {
  const a = answers.get(input.conversationId) ?? { status: 'sent' as const }
  const { prisma } = await import('@/lib/db/prisma')
  const row = await prisma.messages.create({
    data: { workspace_id: input.workspaceId, conversation_id: input.conversationId, sender_type: 'agent', content_type: 'text', content_text: 'x', status: a.status },
    select: { id: true },
  })
  return { messageId: row.id, externalId: a.status === 'sent' ? '1:1' : null, status: a.status, ...(a.error ? { error: a.error } : {}) }
})
vi.mock('@/lib/messaging/send', () => ({ sendMessage }))

const pg = await pgTest()

describe.skipIf(!pg)('telegram broadcasts', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const tg = await import('./telegram')
  const { FREE_BROADCAST_LIMIT } = await import('./free-limit')
  const ws = await workspace({ name: 'Bot' })
  const W = ws.workspaceId
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  const bot = await prisma.channels.create({ data: { workspace_id: W, type: 'telegram', name: 'Bot', external_id: `9${Date.now()}`, display_handle: '@tienda_bot' } })
  // Telegram Business: the owner's personal account, through the same bot.
  const personal = await prisma.channels.create({
    data: { workspace_id: W, type: 'telegram', name: 'Cuenta personal', external_id: `${bot.external_id}:conn1`, settings: { mode: 'business', bot_channel_id: bot.id, business_connection_id: 'conn1' } },
  })
  const vip = await prisma.tags.create({ data: { workspace_id: W, name: 'VIP' } })

  let n = 0
  async function person(name: string, channelId: string, wrote = true) {
    n++
    const c = await prisma.contacts.create({ data: { workspace_id: W, name } })
    await prisma.contact_identities.create({ data: { workspace_id: W, contact_id: c.id, channel_type: 'telegram', external_id: `${1000 + n}` } })
    const conv = await prisma.conversations.create({
      data: { workspace_id: W, contact_id: c.id, channel_id: channelId, channel_type: 'telegram', last_customer_message_at: wrote ? new Date() : null },
    })
    return { contact: c, conv }
  }
  const ana = await person('Ana', bot.id)
  const luis = await person('Luis', bot.id)
  const never = await person('Never wrote', bot.id, false)
  const viaPersonal = await person('Personal chat', personal.id)
  await prisma.contact_tags.create({ data: { workspace_id: W, contact_id: ana.contact.id, tag_id: vip.id } })

  beforeEach(() => {
    answers.clear()
    sendMessage.mockClear()
  })

  it('lists only bots, never personal accounts', async () => {
    expect((await tg.telegramBots(W)).map((b) => b.id)).toEqual([bot.id])
  })

  it('reaches who wrote to the bot, with the tag filter; never the personal account chats', async () => {
    const all = await tg.telegramAudience(W, bot.id, { tagIds: [] })
    const ids = all.ready.map((r) => r.contact_id).sort()
    expect(ids).toEqual([ana.contact.id, luis.contact.id].sort())
    expect(ids).not.toContain(never.contact.id)
    expect(ids).not.toContain(viaPersonal.contact.id)
    expect((await tg.telegramAudience(W, bot.id, { tagIds: [vip.id] })).ready.map((r) => r.contact_id)).toEqual([ana.contact.id])
    // A personal account can't be chosen to broadcast from.
    expect(await tg.telegramAudienceCount(W, personal.id, { tagIds: [] })).toBeNull()
    expect(await tg.createTelegramBroadcast(W, ws.userId, { channelId: personal.id, name: 'x', message: { text: 'Hola', image_url: '' }, audience: { tagIds: [] }, scheduledAt: null })).toEqual({
      ok: false,
      error: 'not_found',
    })
  })

  it('refuses a paused bot', async () => {
    await prisma.channels.update({ where: { id: bot.id }, data: { status: 'disconnected', status_detail: 'paused' } })
    try {
      expect((await tg.telegramBots(W))[0].paused).toBe(true)
      expect(await tg.createTelegramBroadcast(W, ws.userId, { channelId: bot.id, name: 'x', message: { text: 'Hola', image_url: '' }, audience: { tagIds: [] }, scheduledAt: null })).toEqual({
        ok: false,
        error: 'paused',
      })
    } finally {
      await prisma.channels.update({ where: { id: bot.id }, data: { status: 'connected', status_detail: null } })
    }
  })

  it('counts toward the free plan limit', async () => {
    const old = await prisma.broadcasts.create({ data: { workspace_id: W, name: 'Old', template_name: 't', status: 'sent' } })
    const filler = await prisma.contacts.create({ data: { workspace_id: W, name: 'Filler' } })
    await prisma.broadcast_recipients.createMany({
      data: Array.from({ length: FREE_BROADCAST_LIMIT - 1 }, () => ({ workspace_id: W, broadcast_id: old.id, contact_id: filler.id, status: 'sent' })),
    })
    try {
      const r = await tg.createTelegramBroadcast(W, ws.userId, { channelId: bot.id, name: 'Promo', message: { text: 'Hola', image_url: '' }, audience: { tagIds: [] }, scheduledAt: null })
      expect(r).toMatchObject({ ok: false, error: 'broadcast_limit', quota: { remaining: 1 } })
      // One person fits.
      const one = await tg.createTelegramBroadcast(W, ws.userId, { channelId: bot.id, name: 'Promo VIP', message: { text: 'Hola', image_url: '' }, audience: { tagIds: [vip.id] }, scheduledAt: null })
      expect(one).toMatchObject({ ok: true, recipients: 1 })
      if (one.ok) await prisma.broadcasts.delete({ where: { id: one.id } })
    } finally {
      await prisma.broadcasts.delete({ where: { id: old.id } })
    }
  })

  it('sends with the throttle, marks a blocked chat and skips it (and recent ones) next time', async () => {
    answers.set(luis.conv.id, { status: 'failed', error: 'Telegram: Forbidden: bot was blocked by the user' })
    const r = await tg.createTelegramBroadcast(W, ws.userId, { channelId: bot.id, name: 'Promo', message: { text: '*Oferta*', image_url: 'https://x.test/a.png' }, audience: { tagIds: [] }, scheduledAt: null })
    expect(r).toMatchObject({ ok: true, recipients: 2 })
    if (!r.ok) return
    const sleeps: number[] = []
    await tg.processTelegramBroadcast(W, r.id, { now: () => 0, sleep: async (ms) => void sleeps.push(ms) })

    expect(sendMessage).toHaveBeenCalledTimes(2)
    expect(sendMessage.mock.calls[0][0]).toMatchObject({ content: { type: 'media', mediaType: 'image', url: 'https://x.test/a.png', caption: '*Oferta*' }, metadata: { source: 'broadcast' } })
    const rows = await prisma.broadcast_recipients.findMany({ where: { broadcast_id: r.id }, select: { contact_id: true, status: true, error_message: true } })
    expect(rows.find((x) => x.contact_id === ana.contact.id)).toMatchObject({ status: 'sent' })
    expect(rows.find((x) => x.contact_id === luis.contact.id)).toMatchObject({ status: 'failed', error_message: 'blocked' })
    expect(await prisma.broadcasts.findUnique({ where: { id: r.id }, select: { status: true, sent_count: true, failed_count: true } })).toEqual({ status: 'sent', sent_count: 1, failed_count: 1 })
    expect((await prisma.conversations.findUnique({ where: { id: luis.conv.id }, select: { customer_blocked_at: true } }))?.customer_blocked_at).not.toBeNull()

    // Next one: Luis blocked the bot, Ana got one less than 24 h ago.
    expect(await tg.telegramAudienceCount(W, bot.id, { tagIds: [] })).toEqual({ ready: 0, blocked: 1, too_soon: 1 })
  })

  it('keeps a recipient pending when Telegram asks to slow down', async () => {
    const zoe = await person('Zoe', bot.id)
    answers.set(zoe.conv.id, { status: 'failed', error: 'Too Many Requests: retry after 3' })
    const r = await tg.createTelegramBroadcast(W, ws.userId, { channelId: bot.id, name: 'Promo 2', message: { text: 'Hola', image_url: '' }, audience: { tagIds: [] }, scheduledAt: null })
    expect(r).toMatchObject({ ok: true, recipients: 1 })
    if (!r.ok) return
    await tg.processTelegramBroadcast(W, r.id, { now: () => 0, sleep: async () => {} })
    expect(await prisma.broadcast_recipients.findFirst({ where: { broadcast_id: r.id }, select: { status: true } })).toEqual({ status: 'pending' })
    expect(await prisma.broadcasts.findUnique({ where: { id: r.id }, select: { status: true } })).toEqual({ status: 'sending' })
    // No failed message left in the chat.
    expect(await prisma.messages.count({ where: { conversation_id: zoe.conv.id } })).toBe(0)
  })
})
