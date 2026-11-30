import { authorizationServerMetadata } from '@/lib/mcp/urls'
import { json, preflight } from '@/lib/mcp/http'

/** RFC 8414: Whasalia's OAuth server for MCP clients. */
export function GET() {
  return json(authorizationServerMetadata(), { headers: { 'Cache-Control': 'public, max-age=3600' } })
}

export const OPTIONS = preflight
