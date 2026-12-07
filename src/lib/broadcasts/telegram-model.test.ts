import { describe, expect, it } from 'vitest'
import { TG_CAPTION_MAX, TG_TEXT_MAX, isBlockedError, parseTelegramMessage, retryAfterSeconds, telegramMessageIssues, throttled } from './telegram-model'

describe('telegram broadcast message', () => {
  it('parses and trims', () => {
    expect(parseTelegramMessage({ text: '  Hola  ', image_url: ' https://x.test/a.png ' })).toEqual({ text: 'Hola', image_url: 'https://x.test/a.png' })
    expect(parseTelegramMessage({ text: 1 })).toBeNull()
    expect(parseTelegramMessage(null)).toBeNull()
  })

  it('keeps one Bot API call per person: text up to 4096, with an image up to the caption limit', () => {
    expect(telegramMessageIssues({ text: '', image_url: '' })).toEqual(['text_empty'])
    expect(telegramMessageIssues({ text: 'a'.repeat(TG_TEXT_MAX), image_url: '' })).toEqual([])
    expect(telegramMessageIssues({ text: 'a'.repeat(TG_TEXT_MAX + 1), image_url: '' })).toEqual(['text_long'])
    expect(telegramMessageIssues({ text: 'a'.repeat(TG_CAPTION_MAX + 1), image_url: 'https://x.test/a.png' })).toEqual(['caption_long'])
    expect(telegramMessageIssues({ text: 'Hola', image_url: 'http://x.test/a.png' })).toEqual(['image_url'])
  })
})

describe('telegram errors', () => {
  it('spots a blocked bot (403)', () => {
    expect(isBlockedError('Telegram: Forbidden: bot was blocked by the user')).toBe(true)
    expect(isBlockedError('Telegram: Forbidden: user is deactivated')).toBe(true)
    expect(isBlockedError('Bad Request: chat not found')).toBe(false)
    expect(isBlockedError(undefined)).toBe(false)
  })

  it('reads retry after from a 429', () => {
    expect(retryAfterSeconds('Too Many Requests: retry after 7')).toBe(7)
    expect(retryAfterSeconds('Too Many Requests')).toBe(1)
    expect(retryAfterSeconds('Forbidden: bot was blocked by the user')).toBeNull()
  })
})

describe('throttled', () => {
  function fakeClock() {
    let t = 0
    const sleeps: number[] = []
    return { clock: { now: () => t, sleep: async (ms: number) => void (sleeps.push(ms), (t += ms)) }, sleeps, advance: (ms: number) => (t += ms), time: () => t }
  }

  it('never starts more than N per second', async () => {
    const { clock, sleeps, time } = fakeClock()
    const starts: number[] = []
    const items = Array.from({ length: 60 }, (_, i) => i)
    const done = await throttled(
      items,
      25,
      async () => {
        starts.push(time())
        return 'ok'
      },
      clock,
    )
    expect(done).toBe(60)
    // 25 + 25 + 10, one second apart.
    expect(sleeps).toEqual([1000, 1000])
    for (const s of new Set(starts)) expect(starts.filter((x) => x >= s && x < s + 1000).length).toBeLessThanOrEqual(25)
  })

  it('only waits what is left of the second', async () => {
    const { clock, sleeps, advance } = fakeClock()
    await throttled(
      [1, 2, 3, 4],
      2,
      async () => {
        advance(300)
        return 'ok'
      },
      clock,
    )
    // Each batch of 2 took 600 ms (sequential fake time) → waits 400 ms between batches.
    expect(sleeps).toEqual([400])
  })

  it('stops after the batch where Telegram asked to slow down', async () => {
    const { clock } = fakeClock()
    const seen: number[] = []
    const done = await throttled(
      Array.from({ length: 10 }, (_, i) => i),
      3,
      async (i) => {
        seen.push(i)
        return i === 4 ? 'stop' : 'ok'
      },
      clock,
    )
    expect(done).toBe(6)
    expect(seen).toEqual([0, 1, 2, 3, 4, 5])
  })
})
