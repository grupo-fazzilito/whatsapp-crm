import { describe, expect, it } from 'vitest'
import { cleanCosts, mergeCosts, parseSpecialPlan, specialPricing } from './special-plans'
import { DEFAULT_BILLING } from './pricing'

describe('special plans', () => {
  it('reads what the admin typed, in soles', () => {
    const r = parseSpecialPlan({ name: ' Viral 200k ', price: '450', credits: 200000, step_price: 2.5, payment: 'card', action_costs: { comment_reply: '0', reply: '', nope: 3 } })
    expect(r).toEqual({
      ok: true,
      value: { name: 'Viral 200k', price_cents: 45000, credits: 200000, step_tokens: 1000, step_price_cents: 250, action_costs: { comment_reply: 0 }, payment: 'card', is_active: true, notes: null },
    })
  })

  it('names the first wrong field', () => {
    expect(parseSpecialPlan({ price: 1, credits: 1, step_price: 0, payment: 'card' })).toEqual({ ok: false, error: 'invalid_name' })
    expect(parseSpecialPlan({ name: 'x', price: 0, credits: 1, step_price: 0, payment: 'card' })).toEqual({ ok: false, error: 'invalid_price' })
    expect(parseSpecialPlan({ name: 'x', price: 10, credits: 1.5, step_price: 0, payment: 'card' })).toEqual({ ok: false, error: 'invalid_credits' })
    expect(parseSpecialPlan({ name: 'x', price: 10, credits: 1, step_price: -1, payment: 'card' })).toEqual({ ok: false, error: 'invalid_extra' })
    expect(parseSpecialPlan({ name: 'x', price: 10, credits: 1, step_price: 1, payment: 'cash' })).toEqual({ ok: false, error: 'invalid_payment' })
  })

  it('keeps only known actions and puts them over the platform costs', () => {
    expect(cleanCosts({ reply: 3, vision: -1, call_minute: 1.55, foo: 1 })).toEqual({ reply: 3, call_minute: 1.6 })
    const merged = mergeCosts(DEFAULT_BILLING.action_costs, { comment_reply: 0 })
    expect(merged.comment_reply).toBe(0)
    expect(merged.reply).toBe(DEFAULT_BILLING.action_costs.reply)
  })

  it('turns into the pricing shape Culqi and the extra credits use', () => {
    expect(specialPricing({ price_cents: 45000, credits: 200000, step_tokens: 1000, step_price_cents: 250 })).toEqual({ currency: 'PEN', plan_tokens: 200000, step_tokens: 1000, base_price: 450, step_price: 2.5 })
  })
})
