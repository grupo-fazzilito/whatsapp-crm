import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { refreshPurchase } from '@/lib/billing/ve-purchases'

/** GET /api/billing/purchases/:id (admins) → the purchase, read back from Mispidi while pending (back from the payment page). */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await ctx.params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const purchase = await refreshPurchase(guard.ctx.workspace.id, id)
  if (!purchase) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ purchase })
}
