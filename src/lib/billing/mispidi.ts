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

/** From the environment (MISPIDI_*), or null when anything is missing. */
export function mispidiConfig(env: Record<string, string | undefined> = process.env): MispidiConfig | null {
  const baseUrl = (env.MISPIDI_BASE_URL?.trim() || 'https://sandbox.api.spidipagos.com').replace(/\/+$/, '')
  const shortName = env.MISPIDI_SHORT_NAME?.trim()
  const password = env.MISPIDI_PASSWORD?.trim()
  const agreementId = env.MISPIDI_AGREEMENT_ID?.trim()
  const webhookSecret = env.MISPIDI_WEBHOOK_SECRET?.trim()
  if (!shortName || !password || !agreementId || !webhookSecret || !/^https:\/\//.test(baseUrl)) return null
  return { baseUrl, shortName, password, agreementId, webhookSecret }
}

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

export interface MispidiSessionStatus {
  status: MispidiStatus
  bcvRate: number | null
}

/** Reads a payment back from Mispidi (the only proof it was paid: never trust the return URL). */
export async function getPaymentStatus(cfg: MispidiConfig, sessionId: string): Promise<MispidiSessionStatus> {
  type Rate = number | string | null | undefined
  const data = await call<{ status?: string; bcv_rate_usd_ves?: Rate; session_payment?: { payment_details?: { bcv_rate_usd_ves?: Rate } | null } | null }>(
    cfg,
    'GET',
    `/api/v1/ext/payment-sessions/status/${encodeURIComponent(sessionId)}`,
  )
  // The rate comes in session_payment.payment_details (the simulator leaves it null).
  const rate = data.session_payment?.payment_details?.bcv_rate_usd_ves ?? data.bcv_rate_usd_ves
  return { status: toStatus(data.status), bcvRate: rate == null ? null : Number(rate) || null }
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
