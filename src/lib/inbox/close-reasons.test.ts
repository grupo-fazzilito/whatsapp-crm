import { describe, expect, it } from 'vitest'
import { cleanCloseReasons, cleanReason, closeReasonsOf, defaultCloseReasons } from './close-reasons'

describe('close reasons', () => {
  it('defaults in the business language until it edits the list (an empty list included)', () => {
    expect(closeReasonsOf(null, 'es')).toEqual(defaultCloseReasons('es'))
    expect(closeReasonsOf({ inbox: {} }, 'en')[0]).toBe('Sale closed')
    expect(closeReasonsOf({ inbox: { close_reasons: [] } }, 'es')).toEqual([])
    expect(closeReasonsOf({ inbox: { close_reasons: ['Venta'] } }, 'es')).toEqual(['Venta'])
  })
  it('cleans: trims, dedupes case-insensitively, drops junk, caps', () => {
    expect(cleanCloseReasons(['  Venta  cerrada ', 'venta cerrada', '', 3, 'Spam'])).toEqual(['Venta cerrada', 'Spam'])
    expect(cleanCloseReasons(Array.from({ length: 30 }, (_, i) => `r${i}`))).toHaveLength(20)
    expect(cleanReason('  x '.repeat(40))?.length).toBeLessThanOrEqual(60)
    expect(cleanReason('   ')).toBeNull()
    expect(cleanReason(5)).toBeNull()
  })
})
