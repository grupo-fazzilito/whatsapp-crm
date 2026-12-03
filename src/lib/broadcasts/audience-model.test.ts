import { describe, expect, it } from 'vitest'
import { buildCsvAudience, csvFieldIndex, csvFieldsFor, parseCsvText, parseOriginFilter, audienceReady } from './audience-model'

describe('parseCsvText', () => {
  it('handles quotes, semicolons, CRLF and the BOM', () => {
    expect(parseCsvText('﻿a;"b;c";"d ""e"""\r\n1;2;3\r\n\r\n')).toEqual([
      ['a', 'b;c', 'd "e"'],
      ['1', '2', '3'],
    ])
  })
})

describe('buildCsvAudience', () => {
  it('reads a header, normalizes Peru phones, drops duplicates and flags bad rows', () => {
    const r = buildCsvAudience('Nombre,Teléfono,Ciudad\nAna,987654321,Lima\nLuis,+51 912 345 678,Cusco\nAna2,51987654321,Lima\nX,,Lima\nY,123,Lima\n')
    expect(r.error).toBeUndefined()
    expect(r.rows).toEqual([
      { phone: '+51987654321', name: 'Ana', fields: { Ciudad: 'Lima' } },
      { phone: '+51912345678', name: 'Luis', fields: { Ciudad: 'Cusco' } },
    ])
    expect(r.duplicates).toBe(1)
    expect(r.columns).toEqual(['Ciudad'])
    expect(r.invalid).toEqual([
      { line: 5, value: '', reason: 'missing_phone' },
      { line: 6, value: '123', reason: 'invalid_phone' },
    ])
  })
  it('without a header: phone, name', () => {
    const r = buildCsvAudience('987654321\n912345678, Luis\n')
    expect(r.rows).toEqual([{ phone: '+51987654321' }, { phone: '+51912345678', name: 'Luis' }])
  })
  it('enforces the row limit and empty input', () => {
    expect(buildCsvAudience('987654321\n912345678\n913345678', { maxRows: 2 }).error).toBe('too_many')
    expect(buildCsvAudience('  \n').error).toBe('empty')
    expect(buildCsvAudience('telefono\n').error).toBe('empty')
  })
})

describe('csv fields by phone', () => {
  it('finds the row of a contact stored in another format', () => {
    const idx = csvFieldIndex([{ phone: '+51987654321', fields: { cupon: 'A1' } }])
    expect(csvFieldsFor(idx, '51987654321')).toEqual({ cupon: 'A1' })
    expect(csvFieldsFor(idx, '987 654 321')).toEqual({ cupon: 'A1' })
    expect(csvFieldsFor(idx, '+51900000000')).toBeUndefined()
  })
})

describe('parseOriginFilter', () => {
  it('validates sources, ids and touch', () => {
    expect(parseOriginFilter({ source: 'ad', id: 'AD1' })).toEqual({ source: 'ad', id: 'AD1', touch: 'first' })
    expect(parseOriginFilter({ source: 'organic', id: 'x', touch: 'any' })).toEqual({ source: 'organic', id: null, touch: 'any' })
    expect(parseOriginFilter({ source: 'link', id: 'not-a-uuid' })).toBeNull()
    expect(parseOriginFilter({ source: 'tv' })).toBeNull()
    expect(audienceReady({ type: 'origin' })).toBe(false)
    expect(audienceReady({ type: 'origin', origin: { source: 'post' } })).toBe(true)
  })
})
