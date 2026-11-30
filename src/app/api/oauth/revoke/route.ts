import { authenticateClient, clientCredentials, getClient } from '@/lib/mcp/clients'
import { revokeToken } from '@/lib/mcp/oauth'
import { oauthError, preflight, withCors } from '@/lib/mcp/http'

/** RFC 7009 token revocation. Always 200 for a valid client. */
export async function POST(request: Request) {
  const form = new URLSearchParams(await request.text().catch(() => ''))
  const creds = clientCredentials(request, form)
  const client = await getClient(creds.id).catch(() => null)
  if (!client || !authenticateClient(client, creds.secret)) return oauthError('invalid_client', 'Unknown client or bad credentials.', 401)
  const token = form.get('token')
  if (token) await revokeToken(client, token)
  return withCors(new Response(null, { status: 200 }))
}

export const OPTIONS = preflight
