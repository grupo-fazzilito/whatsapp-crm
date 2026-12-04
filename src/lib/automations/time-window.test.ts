import { describe, expect, it } from 'vitest'
import { inTimeWindow } from './time-window'

describe('inTimeWindow («Hora del día»)', () => {
  // 14:30 UTC = 09:30 in Lima (UTC-5).
  const now = new Date('2026-12-04T14:30:00Z')

  it('reads the business clock, not the server one', () => {
    expect(inTimeWindow('09:00-18:00', 'America/Lima', now)).toBe(true)
    expect(inTimeWindow('14:00-15:00', 'America/Lima', now)).toBe(false)
    expect(inTimeWindow('14:00-15:00', 'UTC', now)).toBe(true)
  })

  it('defaults to America/Lima', () => {
    expect(inTimeWindow('09:00-10:00', null, now)).toBe(true)
  })

  it('handles windows over midnight and bad input', () => {
    expect(inTimeWindow('18:00-10:00', 'America/Lima', now)).toBe(true)
    expect(inTimeWindow('10:00-18:00', 'America/Lima', now)).toBe(false)
    expect(inTimeWindow('', 'America/Lima', now)).toBe(false)
  })
})
