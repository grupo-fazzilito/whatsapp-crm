import 'server-only'
import { siteOrigin } from './urls'

// Calls one of the app's own route handlers in-process. Runs inside
// runAsMcpActor, so the handler sees the connection's person and business
// exactly as if they had clicked in the panel.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- route handlers differ in their params type
type Handler = (request: Request, ctx: { params: Promise<any> }) => Promise<Response> | Response

export interface InternalResult<T = Record<string, unknown>> {
  ok: boolean
  status: number
  body: T
}

export async function callRoute<T = Record<string, unknown>>(
  handler: Handler,
  opts: { method?: string; path: string; query?: Record<string, string | number | boolean | undefined | null>; body?: unknown; params?: Record<string, string> },
): Promise<InternalResult<T>> {
  const url = new URL(opts.path, siteOrigin())
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  const init: RequestInit = { method: opts.method ?? 'GET', headers: { 'content-type': 'application/json' } }
  if (opts.body !== undefined) init.body = JSON.stringify(opts.body)
  const res = await handler(new Request(url, init), { params: Promise.resolve(opts.params ?? {}) })
  const body = (await res.json().catch(() => ({}))) as T
  return { ok: res.ok, status: res.status, body }
}

/** The handler's error message, for the tool result. */
export function errorOf(r: InternalResult): string {
  const b = r.body as { error?: unknown; issues?: unknown; message?: unknown }
  const e = typeof b.error === 'string' ? b.error : typeof b.message === 'string' ? b.message : `HTTP ${r.status}`
  return b.issues ? `${e}: ${JSON.stringify(b.issues).slice(0, 1500)}` : e
}
