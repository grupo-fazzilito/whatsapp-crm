import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { snoozeConversation } from '@/lib/inbox/snooze'

/**
 * POST /api/conversations/[id]/snooze { until: ISO date | null }
 * Snoozes the conversation until that moment (it comes back earlier if the
 * customer writes); null wakes it now. → { snoozed_until }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as { until?: unknown } | null
  if (!body || !('until' in body) || (body.until !== null && typeof body.until !== 'string')) {
    return NextResponse.json({ error: 'until must be a date or null' }, { status: 400 })
  }
  const until = body.until === null ? null : new Date(body.until as string)
  const res = await snoozeConversation(db, workspace.id, id, user.id, until)
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.error === 'not_found' ? 404 : 400 })
  return NextResponse.json({ snoozed_until: res.snoozed_until })
}
