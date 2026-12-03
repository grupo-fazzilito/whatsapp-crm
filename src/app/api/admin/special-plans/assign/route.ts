import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { assignPlan } from '@/lib/billing/manual-plans'

/**
 * POST /api/admin/special-plans/assign { workspace_id, plan_id | null, when: 'now' | 'renewal' }
 * Puts a business on a special plan, or back on the standard plan (plan_id null).
 */
export async function POST(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { workspace_id?: unknown; plan_id?: unknown; when?: unknown } | null
  if (typeof body?.workspace_id !== 'string') return NextResponse.json({ error: 'workspace_id is required' }, { status: 400 })
  if (body.plan_id !== null && typeof body.plan_id !== 'string') return NextResponse.json({ error: 'plan_id is required' }, { status: 400 })
  if (body.when !== 'now' && body.when !== 'renewal') return NextResponse.json({ error: 'when must be now or renewal' }, { status: 400 })
  const r = await assignPlan(body.workspace_id, body.plan_id, body.when)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === 'not_found' ? 404 : 409 })
  return NextResponse.json(r)
}
