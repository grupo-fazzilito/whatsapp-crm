import 'server-only'
import { getSunatConfig } from './config'
import { SunatApiError, sunatJson } from './client'

// Whasalia's company in api-sunat (Superadmin → Comprobantes SUNAT → Datos de
// la empresa): certificate, secondary SOL user, fiscal address and beta /
// production, plus what the printed receipt (PDF) shows: logo, phone, email and
// web. Everything goes straight to api-sunat; Whasalia keeps none of it.

export interface SunatCompany {
  ruc: string
  razon_social: string | null
  nombre_comercial: string | null
  direccion: string | null
  ubigeo: string | null
  distrito: string | null
  provincia: string | null
  departamento: string | null
  telefono: string | null
  email: string | null
  web: string | null
  logo_set: boolean
  modo_produccion: boolean
  usuario_sol: string | null
  clave_sol_set: boolean
  certificate: { loaded: boolean; subject: string | null; issuer: string | null; valid_from: string | null; expires_at: string | null; expired: boolean; ruc_matches: boolean | null }
}

export type CompanyResult = { ok: true; data: SunatCompany } | { ok: false; status: number; error: string; errors?: Record<string, string[]> }

const TEXT_FIELDS = { razon_social: 200, nombre_comercial: 200, direccion: 250, distrito: 100, provincia: 100, departamento: 100, usuario_sol: 30, clave_sol: 100, certificado_password: 200, telefono: 30, email: 200, web: 200 } as const
const MAX_CERT_BYTES = 100 * 1024
const CERT_EXT = /\.(pfx|p12|pem)$/i
const MAX_LOGO_BYTES = 512 * 1024
const LOGO_EXT = /\.(png|jpe?g)$/i

/** Only the fields api-sunat takes, checked; empty ones are left out (they don't change). Pure. */
export function companyForm(input: FormData): { ok: true; form: FormData } | { ok: false; errors: Record<string, string[]> } {
  const out = new FormData()
  const errors: Record<string, string[]> = {}
  for (const [k, max] of Object.entries(TEXT_FIELDS)) {
    const v = input.get(k)
    if (typeof v !== 'string') continue
    const s = k === 'clave_sol' || k === 'certificado_password' ? v : v.replace(/\s+/g, ' ').trim()
    if (!s) continue
    if (s.length > max) errors[k] = [`Máximo ${max} caracteres.`]
    else out.set(k, s)
  }
  const usuario = out.get('usuario_sol')
  if (typeof usuario === 'string' && !/^[A-Za-z0-9]{3,30}$/.test(usuario)) errors.usuario_sol = ['Solo letras y números, sin el RUC.']
  const ubigeo = input.get('ubigeo')
  if (typeof ubigeo === 'string' && ubigeo.trim()) {
    if (!/^\d{6}$/.test(ubigeo.trim())) errors.ubigeo = ['El ubigeo tiene 6 dígitos.']
    else out.set('ubigeo', ubigeo.trim())
  }
  const email = out.get('email')
  if (typeof email === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = ['El correo no es válido.']
  const web = out.get('web')
  if (typeof web === 'string') {
    const full = /^https?:\/\//i.test(web) ? web : `https://${web}`
    let okUrl = false
    try { okUrl = /\./.test(new URL(full).hostname) } catch { /* not a URL */ }
    if (okUrl) out.set('web', full)
    else errors.web = ['Escribe la web completa, por ejemplo whasalia.com.']
  }
  const logo = input.get('logo')
  if (logo && typeof logo !== 'string' && logo.size > 0) {
    if (!LOGO_EXT.test(logo.name)) errors.logo = ['El logo debe ser una imagen PNG o JPG.']
    else if (logo.size > MAX_LOGO_BYTES) errors.logo = ['El logo no debe pesar más de 512 KB.']
    else out.set('logo', logo, logo.name)
  } else if (input.get('logo_remove') === '1') out.set('logo_remove', '1')
  const mode = input.get('modo_produccion')
  if (mode === '0' || mode === '1') out.set('modo_produccion', mode)
  const cert = input.get('certificado')
  if (cert && typeof cert !== 'string' && cert.size > 0) {
    if (!CERT_EXT.test(cert.name)) errors.certificado = ['Sube el certificado en formato .pfx, .p12 o .pem.']
    else if (cert.size > MAX_CERT_BYTES) errors.certificado = ['El archivo es muy grande para ser un certificado.']
    else {
      out.set('certificado', cert, cert.name)
      if (/\.(pfx|p12)$/i.test(cert.name) && !out.get('certificado_password')) errors.certificado_password = ['Escribe la contraseña del certificado.']
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, form: out }
}

async function call(init?: { form: FormData }): Promise<CompanyResult> {
  const cfg = await getSunatConfig({ evenIfOff: true })
  if (!cfg) return { ok: false, status: 400, error: 'Primero guarda la conexión con api-sunat (URL, usuario, clave, empresa y sucursal).' }
  try {
    const res = await sunatJson<{ data: SunatCompany }>(cfg, `/v1/companies/${cfg.companyId}/sunat`, init ? { method: 'POST', form: init.form } : {})
    return { ok: true, data: res.data }
  } catch (err) {
    if (err instanceof SunatApiError) {
      const body = err.body as { errors?: Record<string, string[]> } | null
      return { ok: false, status: err.status === 422 ? 422 : 502, error: err.message, ...(body?.errors ? { errors: body.errors } : {}) }
    }
    return { ok: false, status: 502, error: err instanceof Error ? err.message : String(err) }
  }
}

export const getSunatCompany = () => call()

export async function updateSunatCompany(input: FormData): Promise<CompanyResult> {
  const r = companyForm(input)
  if (!r.ok) return { ok: false, status: 422, error: 'Revisa los datos.', errors: r.errors }
  if ([...r.form.keys()].length === 0) return getSunatCompany()
  return call({ form: r.form })
}
