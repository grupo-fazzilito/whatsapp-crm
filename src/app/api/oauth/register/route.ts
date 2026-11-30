import { checkRateLimit } from '@/lib/rate-limit'
import { ClientError, registerClient } from '@/lib/mcp/clients'
import { json, oauthError, preflight } from '@/lib/mcp/http'

/** RFC 7591 dynamic client registration for MCP clients (public). */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!checkRateLimit(`oauth-register:${ip}`, { limit: 20, windowMs: 60 * 60 * 1000 }).success) {
    return oauthError('slow_down', 'Too many registrations. Try again later.', 429)
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object' || Array.isArray(body)) return oauthError('invalid_client_metadata', 'Body must be a JSON object.')
  try {
    return json(await registerClient(body), { status: 201 })
  } catch (err) {
    if (err instanceof ClientError) return oauthError(err.code, err.message)
    console.error('[oauth] register failed:', err)
    return oauthError('server_error', 'Registration failed.', 500)
  }
}

export const OPTIONS = preflight
