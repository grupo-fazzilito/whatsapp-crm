import { describe, expect, it } from 'vitest'
import { extendPaidUntil, formatUsd, normalizeVenezuela, packQuote, validPackCredits } from './credit-packs'

describe('Venezuela credit packs', () => {
  it('buys whole thousands, from 1,000', () => {
    expect(validPackCredits(1000)).toBe(1000)
    expect(validPackCredits('3000')).toBe(3000)
    for (const bad of [0, 500, 1500, 999, -1000, 1000.5, 'x', null, 200_000]) expect(validPackCredits(bad), String(bad)).toBeNull()
  })

  it('US$ 6 and 30 days of paid plan per 1,000 credits', () => {
    const p = normalizeVenezuela(null)
    expect(packQuote(1000, p)).toEqual({ credits: 1000, amount_cents: 600, plan_days: 30 })
    expect(packQuote(3000, p)).toEqual({ credits: 3000, amount_cents: 1800, plan_days: 90 })
    expect(formatUsd(1800)).toBe('US$ 18.00')
  })

  it('keeps stored prices in range', () => {
    expect(normalizeVenezuela({ price_cents: 750, plan_days: 15 })).toEqual({ price_cents: 750, plan_days: 15 })
    expect(normalizeVenezuela({ price_cents: -1, plan_days: 9999 })).toEqual({ price_cents: 600, plan_days: 30 })
  })

  it('adds the days to what is left of the paid plan, or from now', () => {
    const now = new Date('2026-12-11T12:00:00Z')
    expect(extendPaidUntil(null, 30, now).toISOString()).toBe('2027-01-10T12:00:00.000Z')
    expect(extendPaidUntil('2026-12-01T00:00:00Z', 30, now).toISOString()).toBe('2027-01-10T12:00:00.000Z')
    expect(extendPaidUntil('2026-12-21T12:00:00Z', 30, now).toISOString()).toBe('2027-01-20T12:00:00.000Z')
  })
})
