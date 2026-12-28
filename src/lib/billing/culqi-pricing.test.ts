import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { DEFAULT_SUBSCRIPTION, formatPlanCents, overageCentsFor, planCents } from './subscription-pricing'
import { customerPayload } from './culqi'

describe('the plan in soles (Peru, Culqi)', () => {
  const pen = DEFAULT_SUBSCRIPTION

  it('S/ 39.99 a month; extra credits S/ 14.99 per 1,000, prorated', () => {
    expect(pen.currency).toBe('PEN')
    expect(planCents(pen)).toBe(3999)
    expect(formatPlanCents(3999)).toBe('S/ 39.99')
    expect(overageCentsFor(1000, pen)).toBe(1499)
    expect(overageCentsFor(100, pen)).toBe(150)
    expect(overageCentsFor(9000, pen)).toBe(13491)
    expect(overageCentsFor(0, pen)).toBe(0)
  })
})

describe('Culqi customer', () => {
  it('sends the fields Culqi asks for, cleaned', () => {
    expect(
      customerPayload({ firstName: 'Peluquería', lastName: 'Sol S.A.C. 2', email: 'a@b.pe', address: '  Av.  Larco 123 ', city: 'Lima', phone: '+51 987 654 321' }),
    ).toEqual({ first_name: 'Peluquería', last_name: 'Sol S A C', email: 'a@b.pe', address: 'Av. Larco 123', address_city: 'Lima', country_code: 'PE', phone_number: '987654321' })
  })
})
