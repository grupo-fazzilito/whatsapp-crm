import { createMcpHandler } from '@modelcontextprotocol/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { authenticateMcp } from '@/lib/mcp/auth'
import { runAsMcpActor } from '@/lib/mcp/actor'
import { buildMcpServer } from '@/lib/mcp/server'
import { json, preflight, withCors } from '@/lib/mcp/http'
import { mcpUrls } from '@/lib/mcp/urls'

// Whasalia's MCP server (streamable HTTP, stateless). Auth: an OAuth access
// token from /oauth/authorize, or an API key with the `mcp` scope. Each
// request builds a server for that connection and runs its tools as the
// person who approved it, in that business.

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const RATE = { limit: 120, windowMs: 60_000 }

function unauthorized(reason: 'missing' | 'invalid' | 'forbidden') {
  const meta = mcpUrls().resourceMetadata
  if (reason === 'forbidden') {
    return json(
      { error: 'insufficient_scope', error_description: 'Only active owners and admins of the business can use the connector (API keys need the "mcp" scope).' },
      { status: 403, headers: { 'WWW-Authenticate': `Bearer error="insufficient_scope", scope="mcp", resource_metadata="${meta}"` } },
    )
  }
  const err = reason === 'invalid' ? ', error="invalid_token"' : ''
  return json(
    { error: reason === 'invalid' ? 'invalid_token' : 'unauthorized', error_description: 'Connect with OAuth (Whasalia login) or send an API key with the "mcp" scope.' },
    { status: 401, headers: { 'WWW-Authenticate': `Bearer realm="whasalia", resource_metadata="${meta}"${err}` } },
  )
}

async function handle(request: Request): Promise<Response> {
  const auth = await authenticateMcp(request)
  if (!auth.ok) return unauthorized(auth.reason)
  const p = auth.principal
  const limit = checkRateLimit(`mcp:${p.connectionId ?? p.apiKeyId}`, RATE)
  if (!limit.success) return json({ error: 'rate_limited', error_description: 'Too many requests. Wait a minute.' }, { status: 429, headers: { 'Retry-After': '60' } })

  const handler = createMcpHandler(() => buildMcpServer(p), { legacy: 'stateless' })
  try {
    const res = await runAsMcpActor(p.actor, () =>
      handler.fetch(request, { authInfo: { token: p.token, clientId: p.clientId, scopes: ['mcp'], expiresAt: p.expiresAt, resource: new URL(mcpUrls().resource) } }),
    )
    return withCors(res)
  } finally {
    void handler.close().catch(() => undefined)
  }
}

export const POST = handle
export const GET = handle
export const DELETE = handle
export const OPTIONS = preflight
