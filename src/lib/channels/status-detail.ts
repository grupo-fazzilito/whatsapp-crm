// What a channel's status_detail says, in the reader's language. The server
// stores codes (plus Meta's own error text after a colon for the two
// connection failures); the card turns them into words. Older rows have the
// English sentences the server used to store, read the same way.

type T = (key: string, vars?: Record<string, string | number>) => string

/** Number registration (Cloud API) failed during WhatsApp signup: `register_failed:<Meta's error>`. */
export const REGISTER_FAILED = 'register_failed:'
/** Subscribing the app to the WhatsApp account's webhooks failed: `webhook_failed:<Meta's error>`. */
export const WEBHOOK_FAILED = 'webhook_failed:'

const PREFIXES: [string[], string][] = [
  [[REGISTER_FAILED, 'Number registration failed:'], 'channels.card.registerFailed'],
  [[WEBHOOK_FAILED, 'Webhook subscription failed:'], 'channels.card.webhookFailed'],
]

const CODES: Record<string, string> = {
  reply_not_allowed: 'channels.telegram.business.replyNotAllowed',
  tiktok_reauthorize: 'channels.tiktok.reauthorize',
  paused: 'channels.card.pausedNote',
  plan_limit: 'channels.plan.disabled',
}

export function statusDetailText(detail: string, t: T): string {
  if (CODES[detail]) return t(CODES[detail])
  for (const [prefixes, key] of PREFIXES) {
    const prefix = prefixes.find((p) => detail.startsWith(p))
    if (prefix) return t(key, { error: detail.slice(prefix.length).trim() || '—' })
  }
  return detail
}
