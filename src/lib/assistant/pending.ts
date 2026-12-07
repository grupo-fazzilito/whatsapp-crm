import { createHmac, timingSafeEqual } from 'node:crypto'

// Changes Marian prepared and the person must confirm (one or several, e.g.
// «resolve these 5 chats»). The token carries each tool and its arguments, bound to the person and the business, signed and
// valid for 10 minutes, so /api/assistant/confirm can't run anything forged.

const TTL_MS = 10 * 60_000

export interface PendingCall {
  tool: string
  args: Record<string, unknown>
}

/** Most changes one confirmation may run. */
export const MAX_PENDING = 25

interface PendingData {
  actions: PendingCall[]
  userId: string
  workspaceId: string
}

function secret(): string {
  const s = process.env.BETTER_AUTH_SECRET || process.env.ENCRYPTION_KEY
  if (!s) throw new Error('BETTER_AUTH_SECRET is not set')
  return `marian:${s}`
}

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url')

export function signPending(data: PendingData, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ ...data, exp: now + TTL_MS })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyPending(token: string, userId: string, workspaceId: string, now = Date.now()): PendingCall[] | null {
  const [payload, mac] = typeof token === 'string' ? token.split('.') : []
  if (!payload || !mac) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString()) as PendingData & { exp: number }
    if (d.userId !== userId || d.workspaceId !== workspaceId || typeof d.exp !== 'number' || d.exp < now) return null
    if (!Array.isArray(d.actions) || !d.actions.length || d.actions.length > MAX_PENDING) return null
    if (d.actions.some((a) => typeof a?.tool !== 'string' || !a.args || typeof a.args !== 'object')) return null
    return d.actions.map((a) => ({ tool: a.tool, args: a.args }))
  } catch {
    return null
  }
}
