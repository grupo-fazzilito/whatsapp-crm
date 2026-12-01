import 'server-only'
import { lookup } from 'node:dns/promises'
import { isPrivateAddress } from '@/lib/mcp/redirect'

// HTTP to addresses the business typed (its store, its Odoo): https only,
// never our private network, a timeout and a size cap.

export class IntegrationError extends Error {
  constructor(
    /** auth | not_found | unreachable | bad_response | rate_limited | invalid_url | provider */
    public code: string,
    message: string,
    public status?: number,
  ) {
    super(message)
  }
}

const MAX_BYTES = 15 * 1024 * 1024

/** A normalized https base URL (no trailing slash), or throws invalid_url. */
export function normalizeBaseUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) throw new IntegrationError('invalid_url', 'URL required')
  let s = raw.trim()
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  let u: URL
  try {
    u = new URL(s)
  } catch {
    throw new IntegrationError('invalid_url', 'Invalid URL')
  }
  if (u.protocol !== 'https:' && process.env.NODE_ENV === 'production') throw new IntegrationError('invalid_url', 'The address must start with https://')
  if (u.username || u.password) throw new IntegrationError('invalid_url', 'The address cannot include a user or password')
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`
}

export async function assertPublicHost(url: URL) {
  if (process.env.NODE_ENV !== 'production' && process.env.COMMERCE_ALLOW_PRIVATE === '1') return
  const addrs = await lookup(url.hostname, { all: true }).catch(() => [])
  if (addrs.length === 0) throw new IntegrationError('unreachable', `Can't find ${url.hostname}`)
  if (addrs.some((a) => isPrivateAddress(a.address))) throw new IntegrationError('invalid_url', 'That address is not public')
}

export interface FetchJsonResult<T> {
  data: T
  headers: Headers
}

/** JSON request with a timeout; maps HTTP errors to IntegrationError. */
export async function fetchJson<T = unknown>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<FetchJsonResult<T>> {
  const u = new URL(url)
  await assertPublicHost(u)
  let res: Response
  try {
    res = await fetch(u, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(init.timeoutMs ?? 25_000),
      headers: { accept: 'application/json', 'user-agent': 'Whasalia/1.0 (+https://whasalia.com)', ...(init.headers ?? {}) },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new IntegrationError('unreachable', /redirect/i.test(msg) ? 'The address redirects somewhere else: use the final address.' : `Can't reach ${u.host}`)
  }
  const len = Number(res.headers.get('content-length') ?? 0)
  if (len > MAX_BYTES) throw new IntegrationError('bad_response', 'Response too large')
  const text = await res.text()
  if (text.length > MAX_BYTES) throw new IntegrationError('bad_response', 'Response too large')
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    if (res.ok) throw new IntegrationError('bad_response', `The answer from ${u.host} is not JSON (is the address right?)`, res.status)
  }
  if (!res.ok) {
    const code = res.status === 401 || res.status === 403 ? 'auth' : res.status === 404 ? 'not_found' : res.status === 429 ? 'rate_limited' : 'provider'
    const detail = typeof data === 'object' && data ? JSON.stringify(data).slice(0, 300) : text.slice(0, 300)
    throw new IntegrationError(code, `HTTP ${res.status}${detail ? `: ${detail}` : ''}`, res.status)
  }
  return { data: data as T, headers: res.headers }
}

export const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : null
}

export const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null)

/** HTML description → plain text (stores keep HTML). */
export function plainText(html: unknown, max = 4000): string | null {
  if (typeof html !== 'string') return null
  const s = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return s ? s.slice(0, max) : null
}
