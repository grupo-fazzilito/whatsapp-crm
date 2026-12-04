import { describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n/client', () => ({ useI18n: () => ({ t: (k: string) => k }) }))
const { runBulk } = await import('./bulk-actions')

describe('runBulk', () => {
  it('runs every id, a few at a time, and counts the successes', async () => {
    let inFlight = 0
    let peak = 0
    const seen: string[] = []
    const send = async (id: string) => {
      inFlight++
      peak = Math.max(peak, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      seen.push(id)
      return new Response(null, { status: id === 'c3' ? 500 : 200 })
    }
    const ids = Array.from({ length: 10 }, (_, i) => `c${i}`)
    expect(await runBulk(ids, { kind: 'status', status: 'closed' }, send)).toBe(9)
    expect(seen.sort()).toEqual([...ids].sort())
    expect(peak).toBeLessThanOrEqual(4)
  })

  it('a network error counts as a failure, not a crash', async () => {
    const send = async () => {
      throw new Error('offline')
    }
    expect(await runBulk(['a', 'b'], { kind: 'assign', userId: null }, send)).toBe(0)
  })
})
