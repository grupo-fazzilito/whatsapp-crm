import 'server-only'
import { decrypt, encrypt } from '@/lib/whatsapp/encryption'
import { getPlatformSetting, setPlatformSetting } from '@/lib/platform/settings'

// Connection to the shared api-sunat service (boletas and facturas of the plan
// charges), edited in Superadmin → Settings → Billing and stored in
// platform_settings['sunat'] with the password encrypted. Its tokens last a
// day, so Whasalia logs in with its own api-sunat user when it needs one.

export interface StoredSunatSettings {
  enabled?: boolean
  /** Base URL of api-sunat, e.g. https://api-sunat-production.up.railway.app */
  url?: string
  /** Whasalia's user in api-sunat (company_admin of its company) */
  email?: string
  /** encrypted */
  password?: string
  company_id?: number
  branch_id?: number
  serie_boleta?: string
  serie_factura?: string
  /** Charges made from this moment get a receipt (set when it is first enabled). */
  since?: string
}

export interface SunatConfig {
  url: string
  email: string
  password: string
  companyId: number
  branchId: number
  serieBoleta: string
  serieFactura: string
  since: Date
}

export const DEFAULT_SERIES = { boleta: 'B001', factura: 'F001' } as const

export function buildSunatConfig(s: StoredSunatSettings | null): SunatConfig | null {
  if (!s?.enabled || !s.url || !s.email || !s.password || !s.company_id || !s.branch_id || !s.since) return null
  let password: string
  try {
    password = decrypt(s.password)
  } catch {
    console.warn('[sunat] could not decrypt the password (ENCRYPTION_KEY changed?)')
    return null
  }
  return {
    url: s.url.replace(/\/+$/, ''),
    email: s.email,
    password,
    companyId: s.company_id,
    branchId: s.branch_id,
    serieBoleta: s.serie_boleta || DEFAULT_SERIES.boleta,
    serieFactura: s.serie_factura || DEFAULT_SERIES.factura,
    since: new Date(s.since),
  }
}

/**
 * Null while SUNAT is off or not fully set up: charges then get no receipt.
 * `evenIfOff` = the connection as saved, for «Probar conexión» before turning it on.
 */
export async function getSunatConfig(opts: { evenIfOff?: boolean } = {}): Promise<SunatConfig | null> {
  const s = await getPlatformSetting<StoredSunatSettings>('sunat')
  return buildSunatConfig(opts.evenIfOff && s ? { ...s, enabled: true, since: s.since ?? new Date().toISOString() } : s)
}

export interface SunatSettingsUpdate {
  enabled?: boolean
  url?: string
  email?: string
  /** null removes it; empty/undefined keeps it */
  password?: string | null
  company_id?: number
  branch_id?: number
  serie_boleta?: string
  serie_factura?: string
}

export type SunatSettingsError = 'url' | 'email' | 'password' | 'company_id' | 'branch_id' | 'serie_boleta' | 'serie_factura' | 'incomplete'

const URL_RE = /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s?#]*)?$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SERIE_RE = { serie_boleta: /^B[A-Z0-9]{3}$/, serie_factura: /^F[A-Z0-9]{3}$/ } as const

/** Validates and merges an update into what is stored (pure). */
export function mergeSunatSettings(current: StoredSunatSettings, u: SunatSettingsUpdate, now: Date, enc: (v: string) => string): { ok: true; value: StoredSunatSettings } | { ok: false; error: SunatSettingsError } {
  const next: StoredSunatSettings = { ...current }
  if (u.url !== undefined) {
    const url = u.url.trim()
    if (url && !URL_RE.test(url)) return { ok: false, error: 'url' }
    if (url) next.url = url.replace(/\/+$/, '')
    else delete next.url
  }
  if (u.email !== undefined) {
    const email = u.email.trim().toLowerCase()
    if (email && (email.length > 200 || !EMAIL_RE.test(email))) return { ok: false, error: 'email' }
    if (email) next.email = email
    else delete next.email
  }
  if (u.password === null) delete next.password
  else if (typeof u.password === 'string' && u.password) {
    if (u.password.length < 8 || u.password.length > 200) return { ok: false, error: 'password' }
    next.password = enc(u.password)
  }
  for (const k of ['company_id', 'branch_id'] as const) {
    if (u[k] === undefined) continue
    const n = Number(u[k])
    if (!Number.isInteger(n) || n < 1) return { ok: false, error: k }
    next[k] = n
  }
  for (const k of ['serie_boleta', 'serie_factura'] as const) {
    if (u[k] === undefined) continue
    const v = String(u[k]).trim().toUpperCase()
    if (!SERIE_RE[k].test(v)) return { ok: false, error: k }
    next[k] = v
  }
  if (u.enabled !== undefined) {
    if (u.enabled && !(next.url && next.email && next.password && next.company_id && next.branch_id)) return { ok: false, error: 'incomplete' }
    next.enabled = u.enabled
    // Only charges made after it is first turned on get a receipt.
    if (u.enabled && !next.since) next.since = now.toISOString()
  }
  return { ok: true, value: next }
}

export async function updateSunatSettings(u: SunatSettingsUpdate, userId: string | null): Promise<{ ok: true } | { ok: false; error: SunatSettingsError }> {
  const current = (await getPlatformSetting<StoredSunatSettings>('sunat')) ?? {}
  const r = mergeSunatSettings(current, u, new Date(), encrypt)
  if (!r.ok) return r
  await setPlatformSetting('sunat', r.value, userId)
  return { ok: true }
}

/** Admin view: never returns the password. */
export async function maskedSunatSettings() {
  const s = (await getPlatformSetting<StoredSunatSettings>('sunat')) ?? {}
  return {
    enabled: !!s.enabled,
    ready: !!buildSunatConfig(s),
    url: s.url ?? '',
    email: s.email ?? '',
    password_set: !!s.password,
    company_id: s.company_id ?? null,
    branch_id: s.branch_id ?? null,
    serie_boleta: s.serie_boleta ?? DEFAULT_SERIES.boleta,
    serie_factura: s.serie_factura ?? DEFAULT_SERIES.factura,
    since: s.since ?? null,
  }
}
