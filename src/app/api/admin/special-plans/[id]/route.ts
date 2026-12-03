import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { regenerateLink, updateSpecialPlan } from '@/lib/billing/special-plan-store'
import { parseSpecialPlan } from '@/lib/billing/special-plans'

/**
 * PATCH /api/admin/special-plans/:id
 *   { action: 'regenerate_link' }  a new hidden link (the old one stops working)
 *   { ...plan fields }             edit it (clients get the change from their next month)
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (body?.action === 'regenerate_link') {
    const plan = await regenerateLink(id)
    return plan ? NextResponse.json({ plan }) : NextResponse.json({ error: 'not_found' }, { status: 404 })
  }
  const parsed = parseSpecialPlan(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const plan = await updateSpecialPlan(id, parsed.value)
  return plan ? NextResponse.json({ plan }) : NextResponse.json({ error: 'not_found' }, { status: 404 })
}
