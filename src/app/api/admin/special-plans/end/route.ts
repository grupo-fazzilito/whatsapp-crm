import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { endManualPlan } from '@/lib/billing/manual-plans'
import { prisma } from '@/lib/db/prisma'

/** POST /api/admin/special-plans/end { workspace_id } → ends a transfer-paid plan now (the contract ended). */
export async function POST(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { workspace_id?: unknown } | null
  if (typeof body?.workspace_id !== 'string') return NextResponse.json({ error: 'workspace_id is required' }, { status: 400 })
  const ended = await endManualPlan(body.workspace_id, 'canceled')
  if (!ended) return NextResponse.json({ error: 'not_running' }, { status: 409 })
  // Back on the standard plan for whenever it subscribes again.
  await prisma.workspaces.update({ where: { id: body.workspace_id }, data: { special_plan_id: null } })
  return NextResponse.json({ ok: true })
}
