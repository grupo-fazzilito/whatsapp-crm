import { after, NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { processWorkspace, retryFailed, startBackfill } from '@/lib/integrations/zoho/sync'

/** POST (admins) { action: 'all' | 'retry' } — «Sincronizar todo» (resumable backfill) or retry the failed items. */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace.id
  const body = (await request.json().catch(() => ({}))) as { action?: string }
  if (body.action === 'retry') {
    const retried = await retryFailed(ws)
    after(() => processWorkspace(ws).catch(() => {}))
    return NextResponse.json({ ok: true, retried })
  }
  const backfill = await startBackfill(ws)
  if (!backfill) return NextResponse.json({ error: 'not_connected' }, { status: 404 })
  after(() => processWorkspace(ws).catch(() => {}))
  return NextResponse.json({ ok: true, backfill })
}
