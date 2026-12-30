import { describe, expect, it } from 'vitest'
import { addMonths, freePeriod } from './free-period'

const d = (s: string) => new Date(s)

describe('free plan monthly period', () => {
  it('runs from one anniversary of the signup to the next', () => {
    expect(freePeriod(d('2026-10-15T12:00:00Z'), d('2026-12-30T08:00:00Z'))).toEqual({ start: d('2026-12-15T12:00:00Z'), end: d('2027-01-15T12:00:00Z') })
    expect(freePeriod(d('2026-10-15T12:00:00Z'), d('2026-12-15T11:59:59Z')).start).toEqual(d('2026-11-15T12:00:00Z'))
    expect(freePeriod(d('2026-10-15T12:00:00Z'), d('2026-12-15T12:00:00Z')).start).toEqual(d('2026-12-15T12:00:00Z'))
  })
  it('the first month starts at signup', () => {
    expect(freePeriod(d('2026-12-20T00:00:00Z'), d('2026-12-30T00:00:00Z'))).toEqual({ start: d('2026-12-20T00:00:00Z'), end: d('2027-01-20T00:00:00Z') })
  })
  it('a signup on the 31st renews on the last day of shorter months', () => {
    expect(addMonths(d('2027-01-31T10:00:00Z'), 1)).toEqual(d('2027-02-28T10:00:00Z'))
    expect(addMonths(d('2027-01-31T10:00:00Z'), 2)).toEqual(d('2027-03-31T10:00:00Z'))
    expect(freePeriod(d('2027-01-31T10:00:00Z'), d('2027-03-01T00:00:00Z'))).toEqual({ start: d('2027-02-28T10:00:00Z'), end: d('2027-03-31T10:00:00Z') })
  })
  it('crosses years', () => {
    expect(freePeriod(d('2025-11-05T00:00:00Z'), d('2027-01-10T00:00:00Z')).start).toEqual(d('2027-01-05T00:00:00Z'))
  })
})
