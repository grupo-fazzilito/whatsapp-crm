import 'server-only'
import type { SunatConfig } from './config'

// HTTP client of the shared api-sunat service. Its tokens last a day: we log
// in with Whasalia's user, keep the token in memory and log in again on a 401.

export class SunatApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message)
  }
}

interface RequestInitLite {
  method?: string
  json?: unknown
  form?: FormData
}

const tokens = new Map<string, string>()
const keyOf = (cfg: SunatConfig) => `${cfg.url}|${cfg.email}`
const TIMEOUT_MS = 60_000

async function login(cfg: SunatConfig): Promise<string> {
  const res = await fetch(`${cfg.url}/api/auth/login`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cfg.email, password: cfg.password }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const body = (await res.json().catch(() => null)) as { access_token?: string; message?: string } | null
  if (!res.ok || !body?.access_token) throw new SunatApiError(`login failed: ${body?.message ?? res.status}`, res.status, body)
  tokens.set(keyOf(cfg), body.access_token)
  return body.access_token
}

/** Calls api-sunat with Whasalia's token. Returns the raw response (JSON or a file). */
export async function sunatRequest(cfg: SunatConfig, path: string, init: RequestInitLite = {}): Promise<Response> {
  const send = (token: string) =>
    fetch(`${cfg.url}/api${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      // FormData sets its own multipart Content-Type.
      body: init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  let res = await send(tokens.get(keyOf(cfg)) ?? (await login(cfg)))
  if (res.status === 401) res = await send(await login(cfg))
  return res
}

/** Same, reading the JSON body; throws SunatApiError when the API says no. */
export async function sunatJson<T>(cfg: SunatConfig, path: string, init: RequestInitLite = {}): Promise<T> {
  const res = await sunatRequest(cfg, path, init)
  const body = (await res.json().catch(() => null)) as (T & { message?: string; errors?: Record<string, string[]> }) | null
  if (!res.ok) {
    const detail = body?.errors ? Object.values(body.errors).flat().join(' ') : ''
    throw new SunatApiError(detail || body?.message || `HTTP ${res.status}`, res.status, body)
  }
  return body as T
}

/** For tests. */
export function forgetSunatTokens() {
  tokens.clear()
}
