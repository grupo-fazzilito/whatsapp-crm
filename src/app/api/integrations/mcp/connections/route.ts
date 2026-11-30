import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { mcpUrls } from '@/lib/mcp/urls'

/** GET /api/integrations/mcp/connections → { mcp_url, connections } (admins): apps connected to this business. */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const rows = await prisma.mcp_connections.findMany({
    where: { workspace_id: guard.ctx.workspace.id, revoked_at: null },
    orderBy: { created_at: 'desc' },
    select: { id: true, client_name: true, created_at: true, last_used_at: true, users: { select: { name: true, email: true } } },
  })
  return NextResponse.json({
    mcp_url: mcpUrls().resource,
    connections: rows.map((r) => ({ id: r.id, client_name: r.client_name, created_at: r.created_at, last_used_at: r.last_used_at, user: r.users ? { name: r.users.name, email: r.users.email } : null })),
  })
}
