import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/admin/guard', () => ({ isPlatformAdmin: async () => false }))
// The real module is 'server-only' (throws outside a Server Component build).
vi.mock('@/lib/auth/session', () => ({ getSessionUser: async () => null }))
const { canonicalRedirect, proxy, isStaticFile } = await import('./proxy')

function req(url: string, init: { method?: string; host?: string } = {}) {
  const u = new URL(url)
  return new NextRequest(url, { method: init.method ?? 'GET', headers: { host: init.host ?? u.host } })
}

describe('canonicalRedirect', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('sends www and the railway address to the main domain, keeping path and query', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://whasalia.com')
    expect(canonicalRedirect(req('https://www.whasalia.com/es/pricing?x=1'))?.href).toBe('https://whasalia.com/es/pricing?x=1')
    expect(canonicalRedirect(req('https://app-a45a.up.railway.app/login'))?.href).toBe('https://whasalia.com/login')
  })

  it('leaves the main domain, API routes, non-GET requests and other hosts alone', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://whasalia.com')
    expect(canonicalRedirect(req('https://whasalia.com/es'))).toBeNull()
    expect(canonicalRedirect(req('https://app-a45a.up.railway.app/api/webhooks/meta'))).toBeNull()
    expect(canonicalRedirect(req('https://www.whasalia.com/login', { method: 'POST' }))).toBeNull()
    expect(canonicalRedirect(req('http://localhost:3001/dashboard'))).toBeNull()
  })

  it('does nothing while the site URL is still the railway address', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://app-a45a.up.railway.app')
    expect(canonicalRedirect(req('https://app-a45a.up.railway.app/es'))).toBeNull()
  })
})

describe('Content-Security-Policy', () => {
  it('enforces a fresh nonce policy on pages and hands the nonce to Next', async () => {
    const a = await proxy(req('http://localhost:3105/login'))
    const b = await proxy(req('http://localhost:3105/login'))
    const csp = a.headers.get('content-security-policy')!
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
    expect(csp).not.toContain("'unsafe-inline' ")
    expect(a.headers.get('content-security-policy-report-only')).toBeNull()
    expect(a.headers.get('reporting-endpoints')).toBe('csp="/api/csp-report"')
    expect(b.headers.get('content-security-policy')).not.toBe(csp)
    // Request headers forwarded to the render (x-middleware-request-*).
    const nonce = csp.match(/'nonce-([^']+)'/)![1]
    expect(a.headers.get('x-middleware-request-x-nonce')).toBe(nonce)
    expect(a.headers.get('x-middleware-request-content-security-policy')).toBe(csp)
  })

  it('also covers redirects and marketing pages', async () => {
    const r = await proxy(req('http://localhost:3105/dashboard'))
    expect(r.status).toBe(307)
    expect(r.headers.get('content-security-policy')).toContain("'strict-dynamic'")
    const m = await proxy(req('http://localhost:3105/es'))
    expect(m.headers.get('content-security-policy')).toContain("'nonce-")
  })

  it('gives plain HTML files the same-origin policy and leaves API routes alone', async () => {
    const s = await proxy(req('http://localhost:3105/webchat-demo.html'))
    expect(s.headers.get('content-security-policy')).toContain("script-src 'self';")
    const api = await proxy(req('http://localhost:3105/api/health'))
    expect(api.headers.get('content-security-policy')).toBeNull()
    expect(api.headers.get('x-middleware-request-x-pathname')).toBe('/api/health')
  })

  it('isStaticFile only matches .html files', () => {
    expect(isStaticFile('/webchat-demo.html')).toBe(true)
    expect(isStaticFile('/tienda/mi.tienda')).toBe(false)
    expect(isStaticFile('/es/pricing')).toBe(false)
  })
})
