import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { ackAbuseNotice, pendingAbuseNotice } from '@/lib/billing/channel-abuse'

/** GET /api/billing/abuse-notice (admins) → whether the credits-removed notice is still to be read. */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  return NextResponse.json({ pending: await pendingAbuseNotice(guard.ctx.workspace.id) })
}

/** POST /api/billing/abuse-notice → the owner read it. */
export async function POST() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  await ackAbuseNotice(guard.ctx.workspace.id)
  return NextResponse.json({ ok: true })
}
