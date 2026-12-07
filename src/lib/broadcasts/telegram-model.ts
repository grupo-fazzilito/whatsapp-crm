// Telegram broadcasts (pure parts, shared by the server and the form).
// Telegram bots have no templates: the business writes a free text, with an
// optional image. Each person gets exactly one Bot API call (a text or a
// photo with its caption), which keeps Telegram's 1 message per second per
// chat; the whole send stays under its ~30 messages per second per bot.

/** Longest text Telegram takes in one message. */
export const TG_TEXT_MAX = 4096
/** Longest caption of a photo: with an image the text must fit here (one call per person). */
export const TG_CAPTION_MAX = 1024
/** Messages per second per bot (Telegram allows ~30; we keep a margin). */
export const TG_RATE_PER_SECOND = 25
/** Anti-spam: one Telegram broadcast per person every 24 hours. */
export const TG_MIN_GAP_MS = 24 * 3_600_000

export interface TelegramBroadcastMessage {
  text: string
  /** https URL of an image (optional). */
  image_url: string
}

export type TelegramMessageIssue = 'text_empty' | 'text_long' | 'caption_long' | 'image_url'

export function parseTelegramMessage(raw: unknown): TelegramBroadcastMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.text !== 'string') return null
  return { text: r.text.trim(), image_url: typeof r.image_url === 'string' ? r.image_url.trim() : '' }
}

export function telegramMessageIssues(m: TelegramBroadcastMessage): TelegramMessageIssue[] {
  const out: TelegramMessageIssue[] = []
  if (!m.text) out.push('text_empty')
  if (m.image_url) {
    if (!/^https:\/\/\S+$/i.test(m.image_url) || m.image_url.length > 2000) out.push('image_url')
    if (m.text.length > TG_CAPTION_MAX) out.push('caption_long')
  } else if (m.text.length > TG_TEXT_MAX) out.push('text_long')
  return out
}

/** Telegram refuses the chat for good: the person blocked the bot or deleted their account (403). */
export function isBlockedError(message: string | null | undefined): boolean {
  return !!message && /Forbidden:\s*(bot was blocked|user is deactivated|bot can't initiate)/i.test(message)
}

/** Telegram asks to slow down (429): seconds to wait, or null when it's another error. */
export function retryAfterSeconds(message: string | null | undefined): number | null {
  if (!message || !/too many requests/i.test(message)) return null
  const m = /retry after (\d+)/i.exec(message)
  return m ? Number(m[1]) : 1
}

export interface ThrottleClock {
  now: () => number
  sleep: (ms: number) => Promise<void>
}

const realClock: ThrottleClock = { now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) }

/**
 * Runs `fn` over the items at most `perSecond` per second: a batch of
 * `perSecond` at a time, each batch at least one second after the previous
 * one started. `fn` returning 'stop' (Telegram asked to slow down) ends the
 * run after its batch. Returns how many items were handled.
 */
export async function throttled<T>(
  items: T[],
  perSecond: number,
  fn: (item: T) => Promise<'ok' | 'stop'>,
  clock: ThrottleClock = realClock,
): Promise<number> {
  const size = Math.max(1, Math.floor(perSecond))
  let done = 0
  for (let i = 0; i < items.length; i += size) {
    const started = clock.now()
    const batch = items.slice(i, i + size)
    const results = await Promise.all(batch.map(fn))
    done += batch.length
    if (results.includes('stop')) break
    if (i + size >= items.length) break
    const wait = 1000 - (clock.now() - started)
    if (wait > 0) await clock.sleep(wait)
  }
  return done
}
