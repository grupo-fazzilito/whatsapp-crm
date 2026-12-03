import { describe, expect, it } from 'vitest'
import { buildCsp, generateNonce, reportingEndpoints } from './csp'

function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(csp.split('; ').map((d) => { const [k, ...v] = d.split(' '); return [k, v] }))
}

describe('buildCsp', () => {
  it('page policy: nonce + strict-dynamic, no unsafe-inline/unsafe-eval for scripts', () => {
    const d = directives(buildCsp({ nonce: 'abc123' }))
    expect(d['script-src']).toEqual(expect.arrayContaining(["'self'", "'nonce-abc123'", "'strict-dynamic'"]))
    expect(d['script-src']).not.toContain("'unsafe-inline'")
    expect(d['script-src']).not.toContain("'unsafe-eval'")
    expect(d['script-src-attr']).toEqual(["'none'"])
    // Third-party loaders stay listed as the fallback for old browsers.
    expect(d['script-src']).toEqual(expect.arrayContaining(['https://js.culqi.com', 'https://3ds.culqi.com', 'https://www.googletagmanager.com', 'https://connect.facebook.net']))
  })

  it('keeps inline styles, blocks plugins and framing, and reports violations', () => {
    const d = directives(buildCsp({ nonce: 'n' }))
    expect(d['style-src']).toEqual(["'self'", "'unsafe-inline'"])
    expect(d['object-src']).toEqual(["'none'"])
    expect(d['frame-ancestors']).toEqual(["'none'"])
    expect(d['base-uri']).toEqual(["'self'"])
    expect(d['report-uri']).toEqual(['/api/csp-report'])
    expect(d['report-to']).toEqual(['csp'])
    expect(reportingEndpoints()).toBe('csp="/api/csp-report"')
  })

  it('lets Culqi (3DS bank frames and form), GA, Facebook and the realtime stream through', () => {
    const d = directives(buildCsp({ nonce: 'n' }))
    expect(d['frame-src']).toEqual(["'self'", 'https:'])
    expect(d['form-action']).toEqual(["'self'", 'https:'])
    expect(d['connect-src']).toEqual(expect.arrayContaining(["'self'", 'https://*.culqi.com', 'https://*.google-analytics.com', 'https://*.facebook.com']))
    expect(d['img-src']).toEqual(expect.arrayContaining(['https:', 'data:', 'blob:']))
    expect(d['media-src']).toEqual(expect.arrayContaining(['https:', 'blob:']))
    expect(d['worker-src']).toEqual(["'self'", 'blob:'])
  })

  it("adds 'unsafe-eval' and websockets only in development", () => {
    const d = directives(buildCsp({ nonce: 'n', dev: true }))
    expect(d['script-src']).toContain("'unsafe-eval'")
    expect(d['connect-src']).toEqual(expect.arrayContaining(['ws:', 'wss:']))
  })

  it('static policy (plain HTML files): same-origin scripts only, no nonce', () => {
    const d = directives(buildCsp({ kind: 'static' }))
    expect(d['script-src']).toEqual(["'self'"])
    expect(d['frame-ancestors']).toEqual(["'none'"])
  })

  it('refuses a page policy without a nonce', () => {
    expect(() => buildCsp({})).toThrow()
  })
})

describe('generateNonce', () => {
  it('is base64 and different each time', () => {
    const a = generateNonce()
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/)
    expect(a.length).toBeGreaterThanOrEqual(24)
    expect(generateNonce()).not.toBe(a)
  })
})
