import { describe, expect, it } from 'vitest'
import { authorizationServerMetadata, isOurResource, protectedResourceMetadata } from './urls'

const env = { NEXT_PUBLIC_SITE_URL: 'https://whasalia.com/' }

describe('MCP discovery documents', () => {
  it('points the resource at our authorization server', () => {
    const r = protectedResourceMetadata(env)
    expect(r.resource).toBe('https://whasalia.com/api/mcp')
    expect(r.authorization_servers).toEqual(['https://whasalia.com'])
    const a = authorizationServerMetadata(env)
    expect(a.issuer).toBe('https://whasalia.com')
    expect(a.authorization_endpoint).toBe('https://whasalia.com/oauth/authorize')
    expect(a.code_challenge_methods_supported).toEqual(['S256'])
    expect(a.registration_endpoint).toBe('https://whasalia.com/api/oauth/register')
  })

  it('accepts only our resource', () => {
    expect(isOurResource(null, env)).toBe(true)
    expect(isOurResource('https://whasalia.com/api/mcp/', env)).toBe(true)
    expect(isOurResource('https://whasalia.com', env)).toBe(true)
    expect(isOurResource('https://evil.com/api/mcp', env)).toBe(false)
  })
})
