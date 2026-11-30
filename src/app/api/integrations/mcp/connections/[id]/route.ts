import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { hasRole, isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { revokeConnection } from '@/lib/mcp/oauth'

/** DELETE /api/integrations/mcp/connections/[id]: disconnects the app (owners/admins any, others their own); its tokens stop working at once. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const row = await prisma.mcp_connections.findFirst({ where: { id, workspace_id: guard.ctx.workspace.id, ...(hasRole(guard.ctx.role, 'admin') ? {} : { user_id: guard.ctx.user.id }) }, select: { id: true } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await revokeConnection(row.id)
  return NextResponse.json({ ok: true })
}
