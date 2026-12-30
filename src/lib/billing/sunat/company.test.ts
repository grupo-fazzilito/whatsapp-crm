import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const cfg = { url: 'https://sunat.test', email: 'w@test', password: 'p', companyId: 7, branchId: 8, serieBoleta: 'B001', serieFactura: 'F001', since: new Date() }
const getSunatConfig = vi.fn(async () => cfg as typeof cfg | null)
vi.mock('./config', () => ({ getSunatConfig: (...a: unknown[]) => getSunatConfig(...(a as [])) }))
const sunatJson = vi.fn()
vi.mock('./client', async () => {
  class SunatApiError extends Error {
    constructor(message: string, readonly status: number, readonly body: unknown) {
      super(message)
    }
  }
  return { SunatApiError, sunatJson: (...a: unknown[]) => sunatJson(...a) }
})

const { companyForm, updateSunatCompany, getSunatCompany } = await import('./company')
const { SunatApiError } = await import('./client')

const fd = (o: Record<string, string | File>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

describe('companyForm', () => {
  it('keeps only known, non-empty fields, trimmed', () => {
    const r = companyForm(fd({ razon_social: '  Grupo   Fazzilito  ', nombre_comercial: '', ubigeo: '150101', clave_sol: ' a b ', modo_produccion: '1', ruc: '20999999999', evil: 'x' }))
    if (!r.ok) throw new Error('expected ok')
    expect(Object.fromEntries(r.form.entries())).toEqual({ razon_social: 'Grupo Fazzilito', ubigeo: '150101', clave_sol: ' a b ', modo_produccion: '1' })
  })

  it('checks the certificate, its password, ubigeo and SOL user', () => {
    const pfx = new File([new Uint8Array(10)], 'cert.pfx')
    expect(companyForm(fd({ certificado: pfx }))).toEqual({ ok: false, errors: { certificado_password: ['Escribe la contraseña del certificado.'] } })
    expect(companyForm(fd({ certificado: new File(['x'], 'cert.txt') }))).toMatchObject({ ok: false, errors: { certificado: [expect.any(String)] } })
    expect(companyForm(fd({ certificado: new File([new Uint8Array(200_000)], 'big.pem') }))).toMatchObject({ ok: false, errors: { certificado: [expect.any(String)] } })
    expect(companyForm(fd({ ubigeo: '15A' }))).toMatchObject({ ok: false, errors: { ubigeo: [expect.any(String)] } })
    expect(companyForm(fd({ usuario_sol: '20123456789 FACT' }))).toMatchObject({ ok: false, errors: { usuario_sol: [expect.any(String)] } })
    const ok = companyForm(fd({ certificado: pfx, certificado_password: 'pw', usuario_sol: 'FACTURA1' }))
    expect(ok.ok && (ok.form.get('certificado') as File).name).toBe('cert.pfx')
  })
})

describe('companyForm: printed receipt branding', () => {
  it('passes phone, email, web (made a full https URL) and a PNG/JPG logo', () => {
    const logo = new File([new Uint8Array(2000)], 'whasalia.png', { type: 'image/png' })
    const r = companyForm(fd({ telefono: ' +51 999 888 777 ', email: 'support@whasalia.com', web: 'whasalia.com', logo }))
    if (!r.ok) throw new Error(JSON.stringify(r.errors))
    expect(r.form.get('telefono')).toBe('+51 999 888 777')
    expect(r.form.get('email')).toBe('support@whasalia.com')
    expect(r.form.get('web')).toBe('https://whasalia.com')
    expect((r.form.get('logo') as File).name).toBe('whasalia.png')
    expect(r.form.get('logo_remove')).toBeNull()
  })

  it('rejects a bad email, web or logo; logo_remove only without a new logo', () => {
    expect(companyForm(fd({ email: 'nope' }))).toMatchObject({ ok: false, errors: { email: [expect.any(String)] } })
    expect(companyForm(fd({ web: 'whasalia' }))).toMatchObject({ ok: false, errors: { web: [expect.any(String)] } })
    expect(companyForm(fd({ logo: new File(['x'], 'logo.gif') }))).toMatchObject({ ok: false, errors: { logo: [expect.any(String)] } })
    expect(companyForm(fd({ logo: new File([new Uint8Array(600_000)], 'big.jpg') }))).toMatchObject({ ok: false, errors: { logo: [expect.any(String)] } })
    const rm = companyForm(fd({ logo_remove: '1' }))
    expect(rm.ok && rm.form.get('logo_remove')).toBe('1')
    const both = companyForm(fd({ logo_remove: '1', logo: new File([new Uint8Array(10)], 'l.jpg') }))
    expect(both.ok && both.form.get('logo_remove')).toBeNull()
  })
})

describe('updateSunatCompany', () => {
  beforeEach(() => {
    sunatJson.mockReset()
    getSunatConfig.mockResolvedValue(cfg)
  })

  it('sends the form to its own company in api-sunat', async () => {
    sunatJson.mockResolvedValue({ data: { ruc: '20123456789' } })
    const r = await updateSunatCompany(fd({ usuario_sol: 'FACTURA1', clave_sol: 'secret' }))
    expect(r).toEqual({ ok: true, data: { ruc: '20123456789' } })
    const [, path, init] = sunatJson.mock.calls[0]
    expect(path).toBe('/v1/companies/7/sunat')
    expect(init.method).toBe('POST')
    expect(Object.fromEntries((init.form as FormData).entries())).toEqual({ usuario_sol: 'FACTURA1', clave_sol: 'secret' })
  })

  it('passes api-sunat field errors through; nothing to change → just reads', async () => {
    sunatJson.mockRejectedValue(new SunatApiError('La contraseña del certificado no es correcta.', 422, { errors: { certificado_password: ['La contraseña del certificado no es correcta.'] } }))
    const r = await updateSunatCompany(fd({ certificado: new File(['x'], 'c.pfx'), certificado_password: 'bad' }))
    expect(r).toMatchObject({ ok: false, status: 422, errors: { certificado_password: ['La contraseña del certificado no es correcta.'] } })

    sunatJson.mockResolvedValue({ data: { ruc: '1' } })
    await updateSunatCompany(fd({ nombre_comercial: '' }))
    expect(sunatJson.mock.calls.at(-1)?.[2]).toEqual({})
  })

  it('without a saved connection it says so', async () => {
    getSunatConfig.mockResolvedValue(null)
    expect(await getSunatCompany()).toMatchObject({ ok: false, status: 400 })
  })
})
