import { createHmac, timingSafeEqual } from 'node:crypto'

// A change Marian prepared and the person must confirm. The token carries the
// tool and its arguments, bound to the person and the business, signed and
// valid for 10 minutes, so /api/assistant/confirm can't run anything forged.

const TTL_MS = 10 * 60_000

interface PendingData {
  tool: string
  args: Record<string, unknown>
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

export function verifyPending(token: string, userId: string, workspaceId: string, now = Date.now()): { tool: string; args: Record<string, unknown> } | null {
  const [payload, mac] = typeof token === 'string' ? token.split('.') : []
  if (!payload || !mac) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString()) as PendingData & { exp: number }
    if (d.userId !== userId || d.workspaceId !== workspaceId || typeof d.exp !== 'number' || d.exp < now) return null
    if (typeof d.tool !== 'string' || !d.args || typeof d.args !== 'object') return null
    return { tool: d.tool, args: d.args }
  } catch {
    return null
  }
}
