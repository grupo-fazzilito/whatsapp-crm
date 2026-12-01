import { describe, expect, it } from 'vitest'
import { safeNext, SUBSCRIBE_PATH, withNext } from './checkout-path'

describe('checkout path', () => {
  it('only same-site paths', () => {
    expect(safeNext(SUBSCRIBE_PATH)).toBe(SUBSCRIBE_PATH)
    expect(safeNext('//evil.com')).toBeNull()
    expect(safeNext('/\\evil.com')).toBeNull()
    expect(safeNext('https://evil.com')).toBeNull()
    expect(safeNext(null)).toBeNull()
  })
  it('keeps the billing query through ?next=', () => {
    const url = new URL(withNext('/login', SUBSCRIBE_PATH), 'https://x')
    expect(url.searchParams.get('next')).toBe(SUBSCRIBE_PATH)
  })
})
