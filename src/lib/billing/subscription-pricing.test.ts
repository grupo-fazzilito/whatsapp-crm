import { describe, expect, it } from 'vitest'
import { DEFAULT_SUBSCRIPTION, formatPlanCents, normalizeSubscription, planCents } from './subscription-pricing'

describe('the monthly plan (soles)', () => {
  it('S/ 39.99 for 2,000 credits by default', () => {
    expect(planCents(DEFAULT_SUBSCRIPTION)).toBe(3999)
    expect(formatPlanCents(3999)).toBe('S/ 39.99')
  })

  it('cleans admin settings', () => {
    expect(normalizeSubscription(null)).toEqual(DEFAULT_SUBSCRIPTION)
    expect(normalizeSubscription({ base_price: 12.345, step_price: -1, step_tokens: 1000 })).toEqual({ currency: 'PEN', plan_tokens: 2000, step_tokens: 1000, base_price: 12.35, step_price: 14.99 })
  })
})
