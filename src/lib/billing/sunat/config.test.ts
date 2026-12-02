import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/platform/settings', () => ({ getPlatformSetting: vi.fn(), setPlatformSetting: vi.fn() }))
vi.mock('@/lib/whatsapp/encryption', () => ({ encrypt: (v: string) => `enc:${v}`, decrypt: (v: string) => v.replace(/^enc:/, '') }))

const { buildSunatConfig, mergeSunatSettings } = await import('./config')
const enc = (v: string) => `enc:${v}`
const now = new Date('2026-12-02T12:00:00Z')
const full = { url: 'https://api-sunat.example.com/', email: 'Whasalia@Example.com', password: 'secret-pass', company_id: 2, branch_id: 3 }

describe('mergeSunatSettings', () => {
  it('validates, encrypts the password and marks when it was turned on', () => {
    const r = mergeSunatSettings({}, { ...full, enabled: true }, now, enc)
    expect(r).toEqual({ ok: true, value: { url: 'https://api-sunat.example.com', email: 'whasalia@example.com', password: 'enc:secret-pass', company_id: 2, branch_id: 3, enabled: true, since: now.toISOString() } })
  })

  it('keeps the first «since» and the password when none is typed', () => {
    const current = { ...full, password: 'enc:old', enabled: false, since: '2026-01-01T00:00:00.000Z' }
    const r = mergeSunatSettings(current, { enabled: true, password: '' }, now, enc)
    expect(r.ok && r.value).toMatchObject({ enabled: true, since: '2026-01-01T00:00:00.000Z', password: 'enc:old' })
  })

  it('rejects bad values and turning on without everything', () => {
    expect(mergeSunatSettings({}, { url: 'http://evil.example.com' }, now, enc)).toEqual({ ok: false, error: 'url' })
    expect(mergeSunatSettings({}, { email: 'nope' }, now, enc)).toEqual({ ok: false, error: 'email' })
    expect(mergeSunatSettings({}, { password: 'short' }, now, enc)).toEqual({ ok: false, error: 'password' })
    expect(mergeSunatSettings({}, { company_id: 0 }, now, enc)).toEqual({ ok: false, error: 'company_id' })
    expect(mergeSunatSettings({}, { serie_boleta: 'F001' }, now, enc)).toEqual({ ok: false, error: 'serie_boleta' })
    expect(mergeSunatSettings({}, { serie_factura: 'f002' }, now, enc)).toMatchObject({ ok: true, value: { serie_factura: 'F002' } })
    expect(mergeSunatSettings({ url: 'https://x.example.com' }, { enabled: true }, now, enc)).toEqual({ ok: false, error: 'incomplete' })
  })
})

describe('buildSunatConfig', () => {
  it('only when it is on and complete', () => {
    expect(buildSunatConfig(null)).toBeNull()
    expect(buildSunatConfig({ ...full, password: 'enc:p', since: now.toISOString() })).toBeNull()
    expect(buildSunatConfig({ ...full, url: 'https://a.example.com', password: 'enc:p', enabled: true, since: now.toISOString() })).toMatchObject({
      url: 'https://a.example.com',
      password: 'p',
      serieBoleta: 'B001',
      serieFactura: 'F001',
    })
  })
})
