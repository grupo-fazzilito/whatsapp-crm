import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db/prisma', () => ({ prisma: {} }))

describe('inbound push throttle', () => {
  it('one push per conversation per minute', async () => {
    const { shouldThrottle } = await import('./server')
    const t = 1_000_000
    expect(shouldThrottle('c1', t)).toBe(false)
    expect(shouldThrottle('c1', t + 30_000)).toBe(true)
    expect(shouldThrottle('c2', t + 30_000)).toBe(false)
    expect(shouldThrottle('c1', t + 61_000)).toBe(false)
  })
})
