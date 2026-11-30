import { checkRateLimit } from '@/lib/rate-limit'
import { ClientError, authenticateClient, clientCredentials, getClient } from '@/lib/mcp/clients'
import { GrantError, exchangeCode, refresh } from '@/lib/mcp/oauth'
import { isOurResource } from '@/lib/mcp/urls'
import { json, oauthError, preflight } from '@/lib/mcp/http'

/** OAuth token endpoint: authorization_code (PKCE) and refresh_token grants. */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!checkRateLimit(`oauth-token:${ip}`, { limit: 60, windowMs: 60_000 }).success) return oauthError('slow_down', 'Too many requests.', 429)

  const type = request.headers.get('content-type') ?? ''
  let form: URLSearchParams
  if (type.includes('application/json')) {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>
    form = new URLSearchParams(Object.entries(b).filter(([, v]) => typeof v === 'string') as [string, string][])
  } else {
    form = new URLSearchParams(await request.text().catch(() => ''))
  }

  const creds = clientCredentials(request, form)
  let client
  try {
    client = await getClient(creds.id)
  } catch (err) {
    if (err instanceof ClientError) return oauthError('invalid_client', err.message, 401)
    throw err
  }
  if (!client || !authenticateClient(client, creds.secret)) return oauthError('invalid_client', 'Unknown client or bad credentials.', 401)
  if (!isOurResource(form.get('resource'))) return oauthError('invalid_target', 'Unknown resource.')

  try {
    const grant = form.get('grant_type')
    if (grant === 'authorization_code') return json(await exchangeCode(client, form.get('code') ?? '', form.get('redirect_uri'), form.get('code_verifier')))
    if (grant === 'refresh_token') return json(await refresh(client, form.get('refresh_token') ?? ''))
    return oauthError('unsupported_grant_type', 'Use authorization_code or refresh_token.')
  } catch (err) {
    if (err instanceof GrantError) return oauthError(err.code, err.message)
    console.error('[oauth] token failed:', err)
    return oauthError('server_error', 'Token request failed.', 500)
  }
}

export const OPTIONS = preflight
