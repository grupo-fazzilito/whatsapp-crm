import { describe, expect, it } from 'vitest'
import { parseCspReports } from './csp-report'

describe('parseCspReports', () => {
  it('reads report-uri bodies and drops query strings', () => {
    expect(parseCspReports({ 'csp-report': {
      'document-uri': 'https://whasalia.com/settings/billing?token=secret',
      'violated-directive': 'script-src-elem',
      'effective-directive': 'script-src-elem',
      'blocked-uri': 'https://evil.example/x.js?a=1',
      'source-file': 'https://whasalia.com/_next/static/chunks/a.js',
      'line-number': 3,
    } })).toEqual([{ page: 'https://whasalia.com/settings/billing', directive: 'script-src-elem', blocked: 'https://evil.example/x.js', source: 'https://whasalia.com/_next/static/chunks/a.js', line: 3, disposition: 'enforce' }])
  })

  it('reads Reporting API batches and ignores other report types', () => {
    const out = parseCspReports([
      { type: 'csp-violation', body: { documentURL: 'https://whasalia.com/es', effectiveDirective: 'frame-src', blockedURL: 'https://x.test', disposition: 'enforce' } },
      { type: 'deprecation', body: { id: 'x' } },
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ page: 'https://whasalia.com/es', directive: 'frame-src', blocked: 'https://x.test', source: null })
  })

  it('returns nothing for junk', () => {
    expect(parseCspReports(null)).toEqual([])
    expect(parseCspReports('x')).toEqual([])
    expect(parseCspReports({ 'csp-report': {} })).toEqual([])
  })
})
