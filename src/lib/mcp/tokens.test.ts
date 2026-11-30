import { describe, expect, it } from 'vitest'
import { isValidChallenge, pkceChallenge, randomSecret, secretMatches, sha256Hex, verifyPkce } from './tokens'

describe('tokens and PKCE', () => {
  it('checks S256 PKCE', () => {
    const verifier = 'dBjftJeZ4CVP-mJ92K-yfwfKBDrA5LkuG8yAu4EjEm4'
    // base64url(sha256(verifier)), computed independently.
    const challenge = 'ZYnUuKWeV1bcF8P0fxVJy7LMLuZKj3KBoO2p7-YZr4g'
    expect(pkceChallenge(verifier)).toBe(challenge)
    expect(verifyPkce(verifier, challenge)).toBe(true)
    expect(verifyPkce(verifier, challenge.replace(/g$/, 'h'))).toBe(false)
    expect(verifyPkce('short', challenge)).toBe(false)
    expect(isValidChallenge(challenge)).toBe(true)
    expect(isValidChallenge('plain')).toBe(false)
  })

  it('makes prefixed random secrets and compares hashes', () => {
    const s = randomSecret('wsm_at_')
    expect(s).toMatch(/^wsm_at_[A-Za-z0-9_-]{43}$/)
    expect(randomSecret('x')).not.toBe(randomSecret('x'))
    expect(secretMatches(s, sha256Hex(s))).toBe(true)
    expect(secretMatches(s, sha256Hex(`${s}x`))).toBe(false)
    expect(secretMatches(s, null)).toBe(false)
  })
})
