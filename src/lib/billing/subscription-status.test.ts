import { describe, expect, it } from 'vitest'
import { dueWithin, limaDay, nextMonth, planState, renewalWindow } from './subscription-status'

describe('planState', () => {
  it('reads the plan of a business', () => {
    expect(planState(null)).toBe('free')
    expect(planState({ status: 'canceled', cancel_at_period_end: true })).toBe('free')
    expect(planState({ status: 'active', cancel_at_period_end: false })).toBe('subscribed')
    expect(planState({ status: 'active', cancel_at_period_end: true })).toBe('canceling')
    expect(planState({ status: 'past_due', cancel_at_period_end: false })).toBe('past_due')
  })
})

describe('renewal dates in Lima', () => {
  // 30 Nov 2026, 22:00 in Lima (1 Dec 03:00 UTC).
  const now = new Date('2026-12-01T03:00:00Z')

  it('uses the Lima day, not UTC', () => {
    expect(limaDay(now)).toBe('2026-11-30')
    expect(nextMonth('2026-12')).toBe('2027-01')
  })

  it('places each renewal', () => {
    expect(renewalWindow('2026-11-29T20:00:00Z', now)).toBe('overdue')
    expect(renewalWindow('2026-11-30T15:00:00Z', now)).toBe('today')
    expect(renewalWindow('2026-12-01T15:00:00Z', now)).toBe('tomorrow')
    expect(renewalWindow('2026-12-06T15:00:00Z', now)).toBe('week')
    expect(renewalWindow('2026-12-20T15:00:00Z', now)).toBe('next_month')
    expect(renewalWindow('2027-01-20T15:00:00Z', now)).toBe('later')
    const mid = new Date('2026-11-10T15:00:00Z')
    expect(renewalWindow('2026-11-25T15:00:00Z', mid)).toBe('month')
  })

  it('groups them by range', () => {
    expect(dueWithin('2026-11-30T15:00:00Z', 'month', now)).toBe(true)
    expect(dueWithin('2026-12-01T15:00:00Z', 'month', now)).toBe(false)
    expect(dueWithin('2026-12-01T15:00:00Z', 'next_month', now)).toBe(true)
    expect(dueWithin('2026-12-01T15:00:00Z', 'week', now)).toBe(true)
  })
})
