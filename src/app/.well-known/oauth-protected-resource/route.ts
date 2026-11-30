import { protectedResourceMetadata } from '@/lib/mcp/urls'
import { json, preflight } from '@/lib/mcp/http'

/** RFC 9728: the MCP connector's resource metadata (also at …/api/mcp). */
export function GET() {
  return json(protectedResourceMetadata(), { headers: { 'Cache-Control': 'public, max-age=3600' } })
}

export const OPTIONS = preflight
