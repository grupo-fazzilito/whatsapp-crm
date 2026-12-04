import { describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n/client', () => ({ useI18n: () => ({ t: (k: string) => k, locale: 'es' }) }))
const { presetTime } = await import('./snooze')
const { matchesFilters, DEFAULT_FILTERS } = await import('@/lib/inbox/filters')

describe('snooze presets', () => {
  // Thursday 2026-12-03, 15:20 local time.
  const now = new Date(2026, 11, 3, 15, 20)
  it('hours from now, tomorrow and next Monday at 9:00', () => {
    expect(presetTime('1h', now).getTime() - now.getTime()).toBe(3600_000)
    expect(presetTime('3h', now).getTime() - now.getTime()).toBe(3 * 3600_000)
    expect(presetTime('tomorrow', now)).toEqual(new Date(2026, 11, 4, 9, 0))
    expect(presetTime('nextWeek', now)).toEqual(new Date(2026, 11, 7, 9, 0))
    // On a Monday, "next week" is the following Monday.
    expect(presetTime('nextWeek', new Date(2026, 11, 7, 8, 0))).toEqual(new Date(2026, 11, 14, 9, 0))
  })
})

describe('snoozed view', () => {
  const snoozed = { status: 'open', snoozed_until: '2026-12-04T09:00:00Z' }
  const awake = { status: 'open', snoozed_until: null }
  it('only "Pospuestas" shows snoozed conversations', () => {
    expect(matchesFilters(snoozed, { ...DEFAULT_FILTERS, view: 'all' })).toBe(false)
    expect(matchesFilters(snoozed, { ...DEFAULT_FILTERS, view: 'snoozed' })).toBe(true)
    expect(matchesFilters(awake, { ...DEFAULT_FILTERS, view: 'snoozed' })).toBe(false)
    expect(matchesFilters(awake, { ...DEFAULT_FILTERS, view: 'all' })).toBe(true)
  })
})
