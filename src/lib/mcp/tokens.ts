import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

// Random secrets (codes, tokens, client secrets) and PKCE. Only the SHA-256
// of a secret is stored. Pure (tested).

export const ACCESS_PREFIX = 'wsm_at_'
export const REFRESH_PREFIX = 'wsm_rt_'
export const CODE_PREFIX = 'wsm_code_'
export const CLIENT_SECRET_PREFIX = 'wsm_cs_'

export const ACCESS_TTL_S = 60 * 60
export const REFRESH_TTL_S = 60 * 60 * 24 * 60
export const CODE_TTL_S = 10 * 60

export function randomSecret(prefix: string, bytes = 32): string {
  return `${prefix}${randomBytes(bytes).toString('base64url')}`
}

export function sha256Hex(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex')
}

/** S256 code challenge of a verifier (RFC 7636). */
export function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier, 'ascii').digest('base64url')
}

/** RFC 7636 §4.1: 43–128 chars of [A-Za-z0-9-._~]. */
export function isValidVerifier(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9\-._~]{43,128}$/.test(v)
}

export function isValidChallenge(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v)
}

export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!isValidVerifier(verifier)) return false
  const a = Buffer.from(pkceChallenge(verifier))
  const b = Buffer.from(challenge)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function secretMatches(secret: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false
  const a = Buffer.from(sha256Hex(secret), 'hex')
  const b = Buffer.from(storedHash, 'hex')
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b)
}
