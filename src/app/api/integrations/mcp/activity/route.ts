import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { hasRole } from '@/lib/workspace/constants'

/** GET /api/integrations/mcp/activity?before=<iso> → { activity }: latest 50 changes made through MCP (owners/admins: all; others: their own). */
export async function GET(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const before = new URL(request.url).searchParams.get('before')
  const beforeDate = before && !Number.isNaN(Date.parse(before)) ? new Date(before) : null
  const rows = await prisma.mcp_activity.findMany({
    where: { workspace_id: guard.ctx.workspace.id, ...(hasRole(guard.ctx.role, 'admin') ? {} : { user_id: guard.ctx.user.id }), ...(beforeDate ? { created_at: { lt: beforeDate } } : {}) },
    orderBy: { created_at: 'desc' },
    take: 50,
    select: { id: true, client_name: true, tool: true, summary: true, target_type: true, target_id: true, undo: true, undone_at: true, created_at: true },
  })
  return NextResponse.json({
    activity: rows.map(({ undo, ...r }) => ({ ...r, undoable: !!undo && !r.undone_at })),
  })
}
