// Public addresses of the MCP connector and its OAuth server. Pure.

export const MCP_PATH = '/api/mcp'
export const MCP_SCOPE = 'mcp'

export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
}

export function mcpUrls(env: Record<string, string | undefined> = process.env) {
  const origin = siteOrigin(env)
  return {
    issuer: origin,
    resource: `${origin}${MCP_PATH}`,
    resourceMetadata: `${origin}/.well-known/oauth-protected-resource${MCP_PATH}`,
    authorize: `${origin}/oauth/authorize`,
    token: `${origin}/api/oauth/token`,
    register: `${origin}/api/oauth/register`,
    revoke: `${origin}/api/oauth/revoke`,
  }
}

/** RFC 9728 document for /api/mcp. */
export function protectedResourceMetadata(env: Record<string, string | undefined> = process.env) {
  const u = mcpUrls(env)
  return {
    resource: u.resource,
    authorization_servers: [u.issuer],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Whasalia',
    resource_documentation: `${u.issuer}/es/integrations#mcp`,
  }
}

/** RFC 8414 document. */
export function authorizationServerMetadata(env: Record<string, string | undefined> = process.env) {
  const u = mcpUrls(env)
  return {
    issuer: u.issuer,
    authorization_endpoint: u.authorize,
    token_endpoint: u.token,
    registration_endpoint: u.register,
    revocation_endpoint: u.revoke,
    scopes_supported: [MCP_SCOPE],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    revocation_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    client_id_metadata_document_supported: true,
    service_documentation: `${u.issuer}/es/integrations#mcp`,
  }
}

/** Same resource, ignoring a trailing slash (RFC 8707 `resource` sent by the client). */
export function isOurResource(resource: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (!resource) return true
  const norm = (s: string) => s.replace(/\/+$/, '')
  const ours = mcpUrls(env)
  return norm(resource) === norm(ours.resource) || norm(resource) === norm(ours.issuer)
}
