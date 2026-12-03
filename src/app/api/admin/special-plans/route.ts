import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { plansOverview } from '@/lib/billing/special-plan-admin'
import { createSpecialPlan } from '@/lib/billing/special-plan-store'
import { parseSpecialPlan } from '@/lib/billing/special-plans'

/** GET /api/admin/special-plans → special plans, businesses per plan, their clients and transfer dues. */
export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await plansOverview())
}

/** POST /api/admin/special-plans { name, price, credits, step_price, step_tokens?, payment, action_costs?, notes? } → a new hidden plan. */
export async function POST(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = parseSpecialPlan(await req.json().catch(() => null))
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  return NextResponse.json({ plan: await createSpecialPlan(parsed.value) })
}
