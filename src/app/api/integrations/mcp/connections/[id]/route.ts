import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { revokeConnection } from '@/lib/mcp/oauth'

/** DELETE /api/integrations/mcp/connections/[id] (admins): disconnects the app; its tokens stop working at once. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const row = await prisma.mcp_connections.findFirst({ where: { id, workspace_id: guard.ctx.workspace.id }, select: { id: true } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await revokeConnection(row.id)
  return NextResponse.json({ ok: true })
}
