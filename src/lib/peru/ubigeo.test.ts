import { describe, expect, it } from 'vitest'
import { findPlace, fold, isUbigeo, loadUbigeo, placeOf } from './ubigeo'

describe('Peru ubigeo list', () => {
  it('has the INEI departamentos, provincias and distritos', async () => {
    const data = await loadUbigeo()
    expect(data).toHaveLength(25)
    const provinces = data.flatMap((d) => d[2])
    expect(provinces).toHaveLength(196)
    const districts = provinces.flatMap((p) => p[2])
    expect(districts.length).toBeGreaterThanOrEqual(1874)
    // Codes are unique and nested (district 150122 is in 1501, in 15).
    expect(new Set(districts.map((d) => d[0])).size).toBe(districts.length)
    for (const [dc, , provs] of data) for (const [pc, , dists] of provs) {
      expect(pc.startsWith(dc)).toBe(true)
      for (const [code] of dists) expect(code.startsWith(pc)).toBe(true)
    }
  })

  it('finds a district by ubigeo', async () => {
    expect(await findPlace('150122')).toEqual({ ubigeo: '150122', department: 'Lima', province: 'Lima', district: 'Miraflores' })
    expect(await findPlace('070101')).toMatchObject({ department: 'Callao', district: 'Callao' })
    expect(await findPlace('999999')).toBeNull()
    expect(await findPlace('15012')).toBeNull()
    expect(placeOf(await loadUbigeo(), 'abc')).toBeNull()
  })

  it('names in title case, Spanish particles lower case', async () => {
    const lima = (await loadUbigeo()).find((d) => d[0] === '15')!
    const names = lima[2][0][2].map((d) => d[1])
    expect(names).toContain('San Juan de Lurigancho')
    expect(names).toContain('Villa El Salvador')
    expect(names).toContain('Breña')
  })

  it('folds for search and checks codes', () => {
    expect(fold('  Jesús María ')).toBe('jesus maria')
    expect(fold('BREÑA')).toBe('brena')
    expect(isUbigeo('150101')).toBe(true)
    expect(isUbigeo('15010')).toBe(false)
    expect(isUbigeo(150101)).toBe(false)
  })
})
