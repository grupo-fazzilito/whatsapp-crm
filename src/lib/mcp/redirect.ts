// Redirect URIs of OAuth clients. Pure (tested).

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])
const BANNED_SCHEMES = new Set(['javascript:', 'data:', 'file:', 'vbscript:', 'about:', 'blob:', 'ftp:', 'ws:', 'wss:'])

/** https anywhere; http only on loopback (native apps); custom app schemes (cursor://…). No fragments. */
export function isAllowedRedirectUri(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 2000) return false
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  if (u.hash) return false
  if (BANNED_SCHEMES.has(u.protocol)) return false
  if (u.protocol === 'https:') return !!u.hostname
  if (u.protocol === 'http:') return LOOPBACK.has(u.hostname)
  return /^[a-z][a-z0-9+.-]*:$/.test(u.protocol)
}

/**
 * The requested redirect_uri matches a registered one: exactly, except that
 * loopback http URIs may use any port (RFC 8252 §7.3).
 */
export function redirectMatches(registered: readonly string[], requested: string): boolean {
  if (registered.includes(requested)) return true
  let req: URL
  try {
    req = new URL(requested)
  } catch {
    return false
  }
  if (req.protocol !== 'http:' || !LOOPBACK.has(req.hostname)) return false
  return registered.some((r) => {
    try {
      const reg = new URL(r)
      return reg.protocol === 'http:' && reg.hostname === req.hostname && reg.pathname === req.pathname && reg.search === req.search
    } catch {
      return false
    }
  })
}

/** Adds query params to a redirect URI (keeps its own query). */
export function withParams(uri: string, params: Record<string, string | undefined>): string {
  const u = new URL(uri)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v)
  return u.toString()
}

/** Is this host an address we must never fetch (SSRF)? Literal IPs only. */
export function isPrivateAddress(ip: string): boolean {
  const v = ip.replace(/^\[|\]$/g, '').toLowerCase()
  if (v.includes(':')) {
    if (v === '::' || v === '::1') return true
    if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v)
    return mapped ? isPrivateAddress(mapped[1]) : false
  }
  const p = v.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}
