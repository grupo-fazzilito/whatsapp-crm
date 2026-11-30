import 'server-only'
import { ClientError, getClient, type OAuthClient } from './clients'
import { redirectMatches, withParams } from './redirect'
import { isValidChallenge } from './tokens'
import { MCP_SCOPE, isOurResource, mcpUrls } from './urls'

// Checks an authorization request (the consent page and its form post use
// the same rules). Errors we may not send back to the client's redirect URI
// (unknown client, unregistered redirect) are shown on our page instead.

export interface AuthorizeRequest {
  client: OAuthClient
  redirectUri: string
  codeChallenge: string
  state: string | undefined
  resource: string | null
}

export type AuthorizeCheck =
  | { ok: true; req: AuthorizeRequest }
  /** Show on our page; never redirect. */
  | { ok: false; kind: 'page'; message: string }
  /** Send back to the client with ?error=. */
  | { ok: false; kind: 'redirect'; to: string }

export const AUTHORIZE_PARAMS = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'] as const

export async function checkAuthorizeRequest(get: (k: string) => string | null | undefined): Promise<AuthorizeCheck> {
  let client: OAuthClient | null = null
  try {
    client = await getClient(get('client_id') ?? null)
  } catch (err) {
    return { ok: false, kind: 'page', message: err instanceof ClientError ? err.message : 'Unknown app.' }
  }
  if (!client) return { ok: false, kind: 'page', message: 'Unknown app (client_id).' }

  const requested = get('redirect_uri')
  const redirectUri = requested ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : null)
  if (!redirectUri || !redirectMatches(client.redirect_uris, redirectUri)) return { ok: false, kind: 'page', message: 'The redirect_uri is not registered for this app.' }

  const state = get('state') ?? undefined
  const back = (error: string, description: string): AuthorizeCheck => ({
    ok: false,
    kind: 'redirect',
    to: withParams(redirectUri, { error, error_description: description, state, iss: mcpUrls().issuer }),
  })
  if (get('response_type') !== 'code') return back('unsupported_response_type', 'Only response_type=code is supported.')
  const challenge = get('code_challenge')
  if (!isValidChallenge(challenge) || get('code_challenge_method') !== 'S256') return back('invalid_request', 'PKCE with S256 is required.')
  const scope = get('scope')
  if (scope && !scope.split(/\s+/).every((s) => s === MCP_SCOPE || s === '')) return back('invalid_scope', `Only the "${MCP_SCOPE}" scope is supported.`)
  const resource = get('resource') ?? null
  if (!isOurResource(resource)) return back('invalid_target', 'Unknown resource.')

  return { ok: true, req: { client, redirectUri, codeChallenge: challenge, state, resource } }
}
