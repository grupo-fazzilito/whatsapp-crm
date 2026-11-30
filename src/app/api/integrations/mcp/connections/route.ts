import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { mcpUrls } from '@/lib/mcp/urls'
import { hasRole } from '@/lib/workspace/constants'

/**
 * GET /api/integrations/mcp/connections → { mcp_url, connections, all }
 * Owners/admins see every app connected to the business; anyone else only
 * their own.
 */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const all = hasRole(guard.ctx.role, 'admin')
  const rows = await prisma.mcp_connections.findMany({
    where: { workspace_id: guard.ctx.workspace.id, revoked_at: null, ...(all ? {} : { user_id: guard.ctx.user.id }) },
    orderBy: { created_at: 'desc' },
    select: { id: true, client_name: true, created_at: true, last_used_at: true, users: { select: { name: true, email: true } } },
  })
  return NextResponse.json({
    mcp_url: mcpUrls().resource,
    all,
    connections: rows.map((r) => ({ id: r.id, client_name: r.client_name, created_at: r.created_at, last_used_at: r.last_used_at, user: r.users ? { name: r.users.name, email: r.users.email } : null })),
  })
}
