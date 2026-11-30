import { NextResponse } from 'next/server'

// CORS and JSON helpers for the MCP / OAuth endpoints. They take bearer
// tokens or client credentials, never cookies, so any origin may call them.

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Mcp-Method, Mcp-Name, Last-Event-ID',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Max-Age': '86400',
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}

export function json(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}): NextResponse {
  return NextResponse.json(body, { status: init.status ?? 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', ...init.headers } })
}

/** RFC 6749 §5.2 error body. */
export function oauthError(error: string, description: string, status = 400, headers?: Record<string, string>): NextResponse {
  return json({ error, error_description: description }, { status, headers })
}

export function withCors(res: Response): Response {
  for (const [k, v] of Object.entries(CORS_HEADERS)) res.headers.set(k, v)
  return res
}
