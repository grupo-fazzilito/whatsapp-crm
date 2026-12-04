import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { listUnreadCounts } from '@/lib/inbox/queries'

/** GET /api/inbox/unread → { conversations: [{id, unread_count, status, needs_human_since}] } */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  try {
    return NextResponse.json({ conversations: await listUnreadCounts(guard.ctx.db) })
  } catch (err) {
    console.error('[inbox] unread failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'No se pudieron cargar los no leídos.' }, { status: 500 })
  }
}
