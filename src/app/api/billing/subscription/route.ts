import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { setOverageLimit } from '@/lib/billing/subscriptions'

const STATUS: Record<string, number> = {
  invalid_tokens: 400,
  invalid_limit: 400,
  gateway_not_configured: 503,
  gateway_error: 502,
  payment_failed: 402,
  not_subscribed: 409,
  already_subscribed: 409,
}

/** PATCH /api/billing/subscription { overage_limit } (admins): most extra credits a month. */
export async function PATCH(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { overage_limit?: unknown } | null
  const r = await setOverageLimit(guard.ctx.workspace.id, body?.overage_limit)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: STATUS[r.error] ?? 400 })
  return NextResponse.json({ overage_limit: r.overage_limit })
}
