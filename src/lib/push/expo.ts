// Expo Push API (https://docs.expo.dev/push-notifications/sending-notifications/).
// Pure helpers + the HTTP call; who gets what is decided in ./server.ts.

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
/** Expo accepts up to 100 messages per request. */
export const EXPO_BATCH = 100

export interface PushMessage {
  to: string
  title: string
  body?: string
  data?: Record<string, string>
  sound?: 'default'
  /** Android notification channel (created by the app). */
  channelId?: string
  priority?: 'default' | 'normal' | 'high'
}

type Ticket = { status: 'ok'; id: string } | { status: 'error'; message?: string; details?: { error?: string } }

export function isExpoPushToken(token: unknown): token is string {
  return typeof token === 'string' && /^Expo(nent)?PushToken\[[^\]]{8,}\]$/.test(token)
}

export function chunk<T>(list: T[], size = EXPO_BATCH): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** Tokens Expo says no longer exist (app uninstalled, token rotated): delete them. */
export function deadTokens(messages: PushMessage[], tickets: Ticket[]): string[] {
  const dead: string[] = []
  tickets.forEach((t, i) => {
    if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' && messages[i]) dead.push(messages[i].to)
  })
  return dead
}

/** Sends in batches; returns the tokens to forget. Never throws. */
export async function sendExpoPush(messages: PushMessage[], fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const dead: string[] = []
  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' }
  // Optional: required only when "enhanced push security" is on in the Expo project.
  if (process.env.EXPO_ACCESS_TOKEN) headers.authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`
  for (const batch of chunk(messages)) {
    try {
      const res = await fetchImpl(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(batch) })
      const json = (await res.json().catch(() => null)) as { data?: Ticket[] } | null
      if (!res.ok || !Array.isArray(json?.data)) {
        console.error('[push] expo send failed:', res.status)
        continue
      }
      dead.push(...deadTokens(batch, json.data))
    } catch (err) {
      console.error('[push] expo send error:', err instanceof Error ? err.message : err)
    }
  }
  return dead
}
