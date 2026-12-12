import 'server-only'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

// Mispidi / SPIDI (Venezuela) — https://docs.mispidi.com/
//   POST /api/spidipagos/login                               → { token } (JWT, ~10 min)
//   POST /api/v1/ext/payment-sessions/buttons                → a payment page (5–20 min)
//   GET  /api/v1/ext/payment-sessions/status/{session_id}    → pending | paid | expired | failed
// The amount goes in US$ (`currency_reference`); Mispidi charges it in
// bolívares at the BCV rate. The customer pays on Mispidi's page (bank debit,
// Pago Móvil or crypto) and Mispidi posts a signed notice to our webhook:
// header `spidi-signature` = HMAC-SHA256 hex of `${spidi-timestamp}.${raw body}`
// with the account's webhook secret.

export interface MispidiConfig {
  baseUrl: string
  shortName: string
  password: string
  agreementId: string
  webhookSecret: string
}

const SANDBOX_URL = 'https://sandbox.api.spidipagos.com'

/**
 * From the environment, or null when anything is missing. Live payments use
 * MISPIDI_* and must name their host (MISPIDI_BASE_URL: Mispidi hands out the
 * production URL with the production keys). Test mode (?test=true, for
 * Mispidi's certification) uses MISPIDI_TEST_*, on the sandbox by default.
 */
export function mispidiConfig(env: Record<string, string | undefined> = process.env, test = false): MispidiConfig | null {
  const p = test ? 'MISPIDI_TEST_' : 'MISPIDI_'
  const baseUrl = (env[`${p}BASE_URL`]?.trim() || (test ? SANDBOX_URL : '')).replace(/\/+$/, '')
  const shortName = env[`${p}SHORT_NAME`]?.trim()
  const password = env[`${p}PASSWORD`]?.trim()
  const agreementId = env[`${p}AGREEMENT_ID`]?.trim()
  const webhookSecret = env[`${p}WEBHOOK_SECRET`]?.trim()
  if (!shortName || !password || !agreementId || !webhookSecret || !/^https:\/\//.test(baseUrl)) return null
  return { baseUrl, shortName, password, agreementId, webhookSecret }
}

/** Live keys, or the test ones for a test purchase. */
export const configFor = (test: boolean): MispidiConfig | null => mispidiConfig(process.env, test)

export class MispidiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'MispidiError'
  }
}

let cached: { key: string; token: string; until: number } | null = null

async function login(cfg: MispidiConfig, force = false): Promise<string> {
  const key = `${cfg.baseUrl}|${cfg.shortName}`
  if (!force && cached && cached.key === key && cached.until > Date.now()) return cached.token
  const res = await fetch(`${cfg.baseUrl}/api/spidipagos/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ short_name: cfg.shortName, password: cfg.password }),
    cache: 'no-store',
  })
  const data = (await res.json().catch(() => ({}))) as { token?: string; message?: string }
  if (!res.ok || !data.token) throw new MispidiError(data.message ?? `Mispidi login failed: ${res.status}`, res.status)
  // The token lasts about 10 minutes: reuse it for 8.
  cached = { key, token: data.token, until: Date.now() + 8 * 60_000 }
  return data.token
}

async function call<T>(cfg: MispidiConfig, method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<T> {
  const send = async (token: string) =>
    fetch(`${cfg.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  let res = await send(await login(cfg))
  // Expired token: log in again once.
  if (res.status === 401) res = await send(await login(cfg, true))
  const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; data?: T }
  if (!res.ok || data.success === false || !data.data) throw new MispidiError(data.message ?? `Mispidi API error: ${res.status}`, res.status)
  return data.data
}

export interface MispidiSession {
  session_id: string
  payment_url: string
}

/** A payment page for `amountCents` US$ (Mispidi converts to bolívares at the BCV rate). */
export async function createPaymentSession(
  cfg: MispidiConfig,
  input: { amountCents: number; payerLabel: string; payer: string; description: string; successUrl: string; failureUrl: string; webhookUrl: string },
): Promise<MispidiSession> {
  const data = await call<{ session_id?: string; payment_url?: string }>(cfg, 'POST', '/api/v1/ext/payment-sessions/buttons', {
    agreement_id: cfg.agreementId,
    amount_reference: input.amountCents / 100,
    currency_reference: 'USD',
    identifier_label: input.payerLabel.slice(0, 60),
    identifier: input.payer.slice(0, 120),
    description: input.description.slice(0, 120),
    success_url: input.successUrl,
    failure_url: input.failureUrl,
    webhook_url: input.webhookUrl,
    // The longest a payment page lasts.
    duration_minutes: 20,
  })
  if (!data.session_id || !data.payment_url) throw new MispidiError('Mispidi did not return a payment page', 502)
  return { session_id: data.session_id, payment_url: data.payment_url }
}

export type MispidiStatus = 'pending' | 'paid' | 'expired' | 'failed'

/** What the payer sees as proof of payment (certification: who paid, how much, bank reference, receipt link). */
export interface MispidiReceipt {
  /** SPIDI's transaction number: the reference for any later query. */
  transaction_id: string | null
  payer: string | null
  document: string | null
  method: string | null
  bank: string | null
  reference: string | null
  amount_ves: number | null
  bcv_rate: number | null
  date: string | null
  url: string | null
}

export interface MispidiSessionStatus {
  status: MispidiStatus
  bcvRate: number | null
  receipt: MispidiReceipt | null
}

const BANKS: Record<string, string> = {
  '0102': 'Banco de Venezuela', '0104': 'Venezolano de Crédito', '0105': 'Mercantil', '0108': 'Provincial', '0114': 'Bancaribe', '0115': 'Exterior', '0128': 'Banco Caroní',
  '0134': 'Banesco', '0137': 'Sofitasa', '0138': 'Banco Plaza', '0151': 'BFC', '0156': '100% Banco', '0163': 'Banco del Tesoro', '0166': 'Banco Agrícola',
  '0168': 'Bancrecer', '0169': 'Mi Banco', '0171': 'Banco Activo', '0172': 'Bancamiga', '0174': 'Banplus', '0175': 'Banco Bicentenario', '0177': 'Banfanb', '0191': 'BNC',
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (...vs: unknown[]): string | null => {
  for (const v of vs) if ((typeof v === 'string' && v.trim()) || typeof v === 'number') return String(v).trim()
  return null
}
const num = (...vs: unknown[]): number | null => {
  for (const v of vs) {
    const n = typeof v === 'string' ? Number(v) : v
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) return n
  }
  return null
}

/**
 * The receipt from a session's status. Field names differ between the
 * simulator (nombre, cedula, banco) and the documented ones (bank_name,
 * bank_reference_id, amount_ves, bcv_rate_usd_ves); both are read.
 */
export function receiptFrom(data: unknown): MispidiReceipt | null {
  const d = obj(data)
  const sp = obj(d?.session_payment)
  if (!sp) return null
  const pd = obj(sp.payment_details) ?? {}
  const owner = obj(obj(sp.receiver_credits)?.owner) ?? {}
  const summary = obj(sp.receiver_credits_summary) ?? {}
  const credited = num(summary.total_amount_ves_credited, owner.amount_ves_credited)
  const fees = num(summary.total_bank_commissions_ves, owner.bank_commissions_ves) ?? 0
  const bankCode = str(pd.banco, pd.bank_code)
  const tx = obj(sp.spidi_transaction) ?? obj(d?.spidi_transaction) ?? {}
  // bank_reference_id comes as "<reference>|<commission>": only the left part matches the bank.
  const ref = str(pd.bank_reference_id, pd.referencePayment, pd.reference, pd.referencia, owner.bank_reference_id, owner.spidi_credit_id)
  const r: MispidiReceipt = {
    transaction_id: str(sp.spidi_transaction_id, sp.transactionSpidi_id, d?.spidi_transaction_id, tx.id),
    payer: str(pd.payer_name, pd.nombre, pd.name),
    document: str(pd.payer_identifier, pd.cedula, pd.payer_id, pd.document, pd.rif),
    method: str(sp.payment_method, pd.payment_method, pd.paid_via),
    bank: str(pd.bank_name, bankCode ? (BANKS[bankCode] ?? bankCode) : null),
    reference: ref ? ref.split('|')[0].trim() || null : null,
    amount_ves: num(pd.amount_ves, pd.monto_ves) ?? (credited ? Math.round((credited + fees) * 100) / 100 : null),
    bcv_rate: num(pd.bcv_rate_usd_ves, sp.bcv_rate_usd_ves, d?.bcv_rate_usd_ves),
    date: str(pd.action_date, owner.receive_date),
    url: str(sp.spidi_transaction_url, sp.transactionSpidi_url, sp.receipt_url, d?.spidi_transaction_url, tx.url),
  }
  return Object.values(r).some((v) => v !== null) ? r : null
}

/** Reads a payment back from Mispidi (the only proof it was paid: never trust the return URL). */
export async function getPaymentStatus(cfg: MispidiConfig, sessionId: string): Promise<MispidiSessionStatus> {
  const data = await call<{ status?: string }>(cfg, 'GET', `/api/v1/ext/payment-sessions/status/${encodeURIComponent(sessionId)}`)
  const receipt = receiptFrom(data)
  return { status: toStatus(data.status), bcvRate: receipt?.bcv_rate ?? null, receipt }
}

/** Mispidi's statuses → ours ('paid_pending' is crypto still confirming: not paid yet). */
export function toStatus(raw: string | null | undefined): MispidiStatus {
  return raw === 'paid' || raw === 'expired' || raw === 'failed' ? raw : 'pending'
}

/** Notices older than this are refused (replays). */
const MAX_SKEW_MS = 15 * 60_000

/** The session a notice is about: `data.session_payment.id` (what Mispidi sends), or `data.session_id`. */
export function noticeSessionId(body: unknown): string | null {
  const data = (body as { data?: { session_payment?: { id?: unknown } | null; session_id?: unknown; id?: unknown } } | null)?.data
  const id = data?.session_payment?.id ?? data?.session_id ?? data?.id
  return typeof id === 'string' && id ? id : null
}

/** True when the notice comes from Mispidi: `spidi-signature` over `${timestamp}.${raw body}`. */
export function verifyWebhook(secret: string, rawBody: string, signature: string | null, timestamp: string | null, now = Date.now()): boolean {
  if (!signature || !timestamp) return false
  // Mispidi sends an ISO date ("2026-12-12T03:46:59.537Z"); epoch seconds/ms are accepted too.
  const ts = Number(timestamp)
  const ms = Number.isFinite(ts) ? (ts < 1e12 ? ts * 1000 : ts) : Date.parse(timestamp)
  if (Number.isFinite(ms) && Math.abs(now - ms) > MAX_SKEW_MS) return false
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')
  const given = signature.trim().toLowerCase().replace(/^sha256=/, '')
  if (given.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}
