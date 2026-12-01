import { describe, expect, it } from 'vitest'
import { DEFAULT_SUBSCRIPTION, formatPlanCents, normalizeSubscription, planCents } from './subscription-pricing'

describe('the monthly plan (soles)', () => {
  it('S/ 39.90 for 2,000 credits by default', () => {
    expect(planCents(DEFAULT_SUBSCRIPTION)).toBe(3990)
    expect(formatPlanCents(3990)).toBe('S/ 39.90')
  })

  it('cleans admin settings', () => {
    expect(normalizeSubscription(null)).toEqual(DEFAULT_SUBSCRIPTION)
    expect(normalizeSubscription({ base_price: 12.345, step_price: -1, step_tokens: 1000 })).toEqual({ currency: 'PEN', plan_tokens: 2000, step_tokens: 1000, base_price: 12.35, step_price: 14.9 })
  })

  it('settings saved before Peru-only keep their soles (pen_*), not the old dollar prices', () => {
    expect(normalizeSubscription({ base_price: 9.9, step_price: 3, pen_base_price: 39.9, pen_step_price: 14.9 } as never)).toMatchObject({ base_price: 39.9, step_price: 14.9 })
  })
})
