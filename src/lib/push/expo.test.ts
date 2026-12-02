import { describe, expect, it, vi } from 'vitest'
import { chunk, deadTokens, isExpoPushToken, sendExpoPush, type PushMessage } from './expo'

const msg = (to: string): PushMessage => ({ to, title: 'Hola' })

describe('expo push helpers', () => {
  it('recognizes Expo push tokens', () => {
    expect(isExpoPushToken('ExponentPushToken[abcdefghijkl]')).toBe(true)
    expect(isExpoPushToken('ExpoPushToken[abcdefghijkl]')).toBe(true)
    expect(isExpoPushToken('fcm-token-123')).toBe(false)
    expect(isExpoPushToken(null)).toBe(false)
  })

  it('splits into batches of 100', () => {
    const parts = chunk(Array.from({ length: 250 }, (_, i) => i))
    expect(parts.map((p) => p.length)).toEqual([100, 100, 50])
  })

  it('picks the tokens Expo says are gone', () => {
    const messages = [msg('a'), msg('b'), msg('c')]
    const tickets = [
      { status: 'ok' as const, id: '1' },
      { status: 'error' as const, details: { error: 'DeviceNotRegistered' } },
      { status: 'error' as const, details: { error: 'MessageRateExceeded' } },
    ]
    expect(deadTokens(messages, tickets)).toEqual(['b'])
  })

  it('sends batches and never throws', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] })))
      .mockRejectedValueOnce(new Error('network'))
    const dead = await sendExpoPush([msg('x'), ...Array.from({ length: 100 }, (_, i) => msg(`y${i}`))].slice(0, 101), fetchImpl as unknown as typeof fetch)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(dead).toEqual(['x'])
  })
})
