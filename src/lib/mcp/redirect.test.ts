import { describe, expect, it } from 'vitest'
import { isAllowedRedirectUri, isPrivateAddress, redirectMatches, withParams } from './redirect'

describe('redirect URIs', () => {
  it('allows https, loopback http and app schemes only', () => {
    expect(isAllowedRedirectUri('https://claude.ai/api/mcp/auth_callback')).toBe(true)
    expect(isAllowedRedirectUri('http://localhost:33418/callback')).toBe(true)
    expect(isAllowedRedirectUri('http://127.0.0.1:5000/cb')).toBe(true)
    expect(isAllowedRedirectUri('cursor://anysphere.cursor-mcp/oauth/callback')).toBe(true)
    expect(isAllowedRedirectUri('http://evil.com/cb')).toBe(false)
    expect(isAllowedRedirectUri('javascript:alert(1)')).toBe(false)
    expect(isAllowedRedirectUri('data:text/html,hi')).toBe(false)
    expect(isAllowedRedirectUri('https://a.com/cb#frag')).toBe(false)
    expect(isAllowedRedirectUri('not a url')).toBe(false)
  })

  it('matches exactly, or loopback on any port', () => {
    expect(redirectMatches(['https://a.com/cb'], 'https://a.com/cb')).toBe(true)
    expect(redirectMatches(['https://a.com/cb'], 'https://a.com/cb2')).toBe(false)
    expect(redirectMatches(['http://localhost:3000/cb'], 'http://localhost:4567/cb')).toBe(true)
    expect(redirectMatches(['http://localhost:3000/cb'], 'http://localhost:4567/other')).toBe(false)
    expect(redirectMatches(['https://a.com:443/cb'], 'https://a.com:8443/cb')).toBe(false)
  })

  it('adds params keeping the existing query', () => {
    expect(withParams('https://a.com/cb?x=1', { code: 'c', state: undefined })).toBe('https://a.com/cb?x=1&code=c')
  })

  it('flags private addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '172.20.0.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:10.0.0.1', '0.0.0.0']) expect(isPrivateAddress(ip)).toBe(true)
    for (const ip of ['8.8.8.8', '104.18.1.1', '2606:4700::1']) expect(isPrivateAddress(ip)).toBe(false)
  })
})
