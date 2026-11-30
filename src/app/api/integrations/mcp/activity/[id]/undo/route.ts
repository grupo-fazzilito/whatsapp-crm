import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { hasRole, isUuid } from '@/lib/workspace/constants'
import { undoActivity } from '@/lib/mcp/activity'

/** POST /api/integrations/mcp/activity/[id]/undo: reverts one MCP change (owners/admins any, others their own). */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const res = await undoActivity(guard.ctx.workspace.id, id, guard.ctx.user.id, { onlyOwn: !hasRole(guard.ctx.role, 'admin') })
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.error === 'not_found' ? 404 : 409 })
  return NextResponse.json({ ok: true })
}
