import { describe, expect, it } from 'vitest'
import { channelAddress, extractRefCode, isLinkCode, linkTarget, newLinkCode, summarizeOrigin, withRefCode, type OriginContactRow } from './model'

describe('campaign codes', () => {
  it('makes readable codes', () => {
    for (let i = 0; i < 50; i++) {
      const c = newLinkCode()
      expect(c).toMatch(/^[a-hj-km-np-z2-9]{6}$/)
      expect(isLinkCode(c)).toBe(true)
    }
    expect(isLinkCode('ab')).toBe(false)
    expect(isLinkCode('../x')).toBe(false)
  })

  it('finds "(ref: code)" in a customer message', () => {
    expect(extractRefCode('Hola, quiero info (ref: abc234)')).toBe('abc234')
    expect(extractRefCode('hola (REF:ABC234) gracias')).toBe('abc234')
    expect(extractRefCode('(ref:  k7m2p9 )')).toBe('k7m2p9')
    expect(extractRefCode('ref abc234')).toBeNull()
    expect(extractRefCode('(ref: a)')).toBeNull()
    expect(extractRefCode(null)).toBeNull()
  })

  it('appends the code to the prefilled text', () => {
    expect(withRefCode('Hola, quiero la promo', 'abc234')).toBe('Hola, quiero la promo (ref: abc234)')
    expect(withRefCode('  ', 'abc234')).toBe('(ref: abc234)')
    expect(extractRefCode(withRefCode('Hola', 'abc234'))).toBe('abc234')
  })
})

describe('linkTarget', () => {
  const wa = { type: 'whatsapp', external_id: 'PN1', display_handle: '+51 999 888 777', settings: {} }
  const ig = { type: 'instagram', external_id: 'IG1', display_handle: '@mi.tienda', settings: { username: 'mi.tienda', page_id: 'PAGE1' } }
  const fb = { type: 'messenger', external_id: 'PAGE1', display_handle: 'Mi Tienda', settings: { page_id: 'PAGE1' } }

  it('opens WhatsApp with the text and the code', () => {
    expect(linkTarget({ channel_type: 'whatsapp', code: 'abc234', message: 'Hola' }, wa)).toBe('https://wa.me/51999888777?text=Hola%20(ref%3A%20abc234)')
  })

  it('opens Instagram and Messenger with ?ref=', () => {
    expect(linkTarget({ channel_type: 'instagram', code: 'abc234' }, ig)).toBe('https://ig.me/m/mi.tienda?ref=abc234')
    expect(linkTarget({ channel_type: 'messenger', code: 'abc234' }, fb)).toBe('https://m.me/PAGE1?ref=abc234')
  })

  it('needs a channel of the same type with a public address', () => {
    expect(linkTarget({ channel_type: 'instagram', code: 'abc234' }, wa)).toBeNull()
    expect(linkTarget({ channel_type: 'whatsapp', code: 'abc234' }, null)).toBeNull()
    expect(channelAddress({ ...wa, display_handle: null })).toBeNull()
    expect(channelAddress({ ...ig, settings: {}, display_handle: null })).toBeNull()
  })
})

describe('summarizeOrigin', () => {
  const row = (o: Partial<OriginContactRow>): OriginContactRow => ({
    contactId: Math.random().toString(36),
    channelType: 'whatsapp',
    sourceType: null,
    sourceId: null,
    headline: null,
    linkId: null,
    linkName: null,
    orders: 0,
    revenue: 0,
    dealsWon: 0,
    dealsValue: 0,
    ...o,
  })

  it('groups new contacts by first touch with conversions', () => {
    const r = summarizeOrigin([
      row({ sourceType: 'ad', sourceId: 'AD1', headline: 'Promo', orders: 2, revenue: 100.5 }),
      row({ sourceType: 'ad', sourceId: 'AD1', headline: 'Promo' }),
      row({ sourceType: 'link', linkId: 'L1', linkName: 'Flyer', channelType: 'instagram', dealsWon: 1, dealsValue: 300 }),
      row({}),
      row({ channelType: null }),
    ])
    expect(r.totals).toMatchObject({ contacts: 5, converted: 2, orders: 2, revenue: 100.5, dealsWon: 1, dealsValue: 300, conversion: 0.4 })
    expect(r.bySource.map((s) => [s.key, s.contacts])).toEqual([['ad', 2], ['organic', 2], ['link', 1]])
    expect(r.byAd).toEqual([expect.objectContaining({ key: 'AD1', label: 'Promo', contacts: 2, converted: 1, conversion: 0.5 })])
    expect(r.byLink).toEqual([expect.objectContaining({ key: 'L1', label: 'Flyer', contacts: 1, dealsWon: 1 })])
    expect(r.byChannel.map((c) => c.key).sort()).toEqual(['instagram', 'none', 'whatsapp'])
  })

  it('is empty without contacts', () => {
    const r = summarizeOrigin([])
    expect(r.totals.contacts).toBe(0)
    expect(r.totals.conversion).toBeNull()
    expect(r.bySource).toEqual([])
  })
})
