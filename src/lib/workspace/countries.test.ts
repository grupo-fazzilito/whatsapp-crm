import { describe, expect, it } from 'vitest'
import { SALES_COUNTRIES, countryDefaults, marketOf } from './countries'

describe('markets', () => {
  it('Venezuela is its own market; every other country (and none) counts as Peru', () => {
    expect(marketOf('VE')).toBe('VE')
    expect(marketOf('ve')).toBe('VE')
    expect(marketOf('PE')).toBe('PE')
    expect(marketOf('MX')).toBe('PE')
    expect(marketOf(null)).toBe('PE')
  })
  it('new businesses pick Peru or Venezuela, with their currency and time zone', () => {
    expect(SALES_COUNTRIES.map((c) => c.code)).toEqual(['PE', 'VE'])
    expect(countryDefaults('VE')).toMatchObject({ currency: 'USD', timezone: 'America/Caracas' })
    expect(countryDefaults('PE')).toMatchObject({ currency: 'PEN', timezone: 'America/Lima' })
  })
})
