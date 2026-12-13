import { describe, expect, it } from 'vitest'
import { DEFAULT_BILLING, normalizeBilling } from './pricing'
import { checkBillingAccount } from './account'

describe('pricing', () => {
  it('defaults: 100 welcome credits, 6 months, S/ 39.99 plan', () => {
    expect(normalizeBilling(null)).toEqual(DEFAULT_BILLING)
    expect(DEFAULT_BILLING.subscription).toMatchObject({ currency: 'PEN', base_price: 39.99, plan_tokens: 2000 })
  })
  it('drops out-of-range values and unknown fields', () => {
    const s = normalizeBilling({ other: 1, expiry_months: 0, action_costs: { reply: 3 } as never } as never)
    expect(s.expiry_months).toBe(6)
    expect(s.action_costs.reply).toBe(3)
    expect(s.action_costs.vision).toBe(2)
    expect(Object.keys(s).sort()).toEqual(['action_costs', 'enforce', 'expiry_months', 'low_credit_threshold', 'setup_help_price', 'subscription', 'venezuela', 'welcome_credits'])
  })

  it('keeps the assisted-setup price editable, 0 hides it', () => {
    expect(normalizeBilling({}).setup_help_price).toBe(250)
    expect(normalizeBilling({ setup_help_price: 199.9 } as never).setup_help_price).toBe(199.9)
    expect(normalizeBilling({ setup_help_price: 0 } as never).setup_help_price).toBe(0)
    expect(normalizeBilling({ setup_help_price: -5 } as never).setup_help_price).toBe(250)
  })
})

describe('billing account', () => {
  it('validates document by type', () => {
    expect(checkBillingAccount({ doc_type: 1, doc_number: '1234567', legal_name: 'Ana', email: 'a@b.pe' })).toEqual({ ok: false, error: 'doc_number' })
    const where = { address: ' Av.  Larco 123 ', city: 'Lima', phone: '+51 987 654 321' }
    expect(checkBillingAccount({ doc_type: 2, doc_number: '20123456789', legal_name: ' Inmobiliaria  Sol SAC ', email: 'Pagos@Sol.PE', ...where })).toEqual({
      ok: true,
      value: { doc_type: 2, doc_number: '20123456789', legal_name: 'Inmobiliaria Sol SAC', email: 'pagos@sol.pe', address: 'Av. Larco 123', city: 'Lima', phone: '51987654321' },
    })
    // Culqi asks for the address, city and phone.
    expect(checkBillingAccount({ doc_type: 1, doc_number: '12345678', legal_name: 'Ana', email: 'a@b.pe', ...where, address: 'x' })).toEqual({ ok: false, error: 'address' })
    expect(checkBillingAccount({ doc_type: 1, doc_number: '12345678', legal_name: 'Ana', email: 'a@b.pe', ...where, phone: '12' })).toEqual({ ok: false, error: 'phone' })
    expect(checkBillingAccount({ doc_type: 9, doc_number: '1', legal_name: 'x', email: 'x' })).toEqual({ ok: false, error: 'doc_type' })
    expect(checkBillingAccount({ doc_type: 1, doc_number: '12345678', legal_name: 'Ana', email: 'nope' })).toEqual({ ok: false, error: 'email' })
  })
})
