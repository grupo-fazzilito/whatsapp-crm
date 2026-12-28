import { describe, expect, it } from 'vitest'
import { SALES_COUNTRIES, countryDefaults, isOpenMarket, marketOf, newMarketOf } from './countries'

describe('markets', () => {
  it('Venezuela is its own market; every other country (and none) counts as Peru', () => {
    expect(marketOf('VE')).toBe('VE')
    expect(marketOf('ve')).toBe('VE')
    expect(marketOf('PE')).toBe('PE')
    expect(marketOf('MX')).toBe('PE')
    expect(marketOf(null)).toBe('PE')
  })
  it('Venezuela is paused: new businesses only get Peru', () => {
    expect(isOpenMarket('PE')).toBe(true)
    expect(isOpenMarket('VE')).toBe(false)
    expect(SALES_COUNTRIES.map((c) => c.code)).toEqual(['PE'])
    expect(newMarketOf('VE')).toBe('PE')
    expect(newMarketOf('PE')).toBe('PE')
  })
  it('each market keeps its currency and time zone', () => {
    expect(countryDefaults('VE')).toMatchObject({ currency: 'USD', timezone: 'America/Caracas' })
    expect(countryDefaults('PE')).toMatchObject({ currency: 'PEN', timezone: 'America/Lima' })
  })
})
