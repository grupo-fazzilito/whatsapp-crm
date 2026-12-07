import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/workspace/context', () => ({
  requireWorkspace: vi.fn(async () => ({ ok: true, ctx: { user: { id: 'u1' }, workspace: { id: 'w1' } } })),
}))
const createTelegramBroadcast = vi.fn()
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => ({ success: true }), rateLimitResponse: vi.fn(), RATE_LIMITS: { broadcast: {} } }))
vi.mock('@/lib/broadcasts/telegram', () => ({ createTelegramBroadcast, telegramBots: vi.fn(async () => []) }))

const { POST } = await import('./route')
const BOT = '6f1c2d3e-4b5a-4c6d-8e7f-001122334455'
const post = (body: unknown) => POST(new Request('http://x/api/broadcasts/telegram', { method: 'POST', body: JSON.stringify(body) }))

describe('POST /api/broadcasts/telegram', () => {
  beforeEach(() => createTelegramBroadcast.mockReset())

  it('rejects an empty or too long message before touching the audience', async () => {
    expect((await post({ channel_id: BOT, name: 'Promo', message: { text: '' } })).status).toBe(400)
    const long = await post({ channel_id: BOT, name: 'Promo', message: { text: 'a'.repeat(1025), image_url: 'https://x.test/a.png' } })
    expect(long.status).toBe(400)
    expect(await long.json()).toEqual({ error: 'issues', issues: ['caption_long'] })
    expect((await post({ channel_id: 'nope', name: 'Promo', message: { text: 'Hola' } })).status).toBe(400)
    expect(createTelegramBroadcast).not.toHaveBeenCalled()
  })

  it('answers 402 with the quota when the free plan limit is reached, 409 for a paused bot', async () => {
    createTelegramBroadcast.mockResolvedValueOnce({ ok: false, error: 'broadcast_limit', quota: { limit: 10, used: 9, remaining: 1, resets_at: 'x' } })
    const r = await post({ channel_id: BOT, name: 'Promo', message: { text: 'Hola' }, tag_ids: ['bad'] })
    expect(r.status).toBe(402)
    expect(await r.json()).toMatchObject({ error: 'broadcast_limit', remaining: 1 })
    expect(createTelegramBroadcast.mock.calls[0][2]).toMatchObject({ channelId: BOT, audience: { tagIds: [] } })
    createTelegramBroadcast.mockResolvedValueOnce({ ok: false, error: 'paused' })
    expect((await post({ channel_id: BOT, name: 'Promo', message: { text: 'Hola' } })).status).toBe(409)
  })

  it('creates the broadcast', async () => {
    createTelegramBroadcast.mockResolvedValueOnce({ ok: true, id: 'b1', recipients: 3 })
    const r = await post({ channel_id: BOT, name: 'Promo', message: { text: 'Hola' } })
    expect(r.status).toBe(201)
    expect(await r.json()).toEqual({ id: 'b1', recipients: 3 })
  })
})
