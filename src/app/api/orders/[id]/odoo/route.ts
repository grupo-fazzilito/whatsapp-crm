import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { exportOrderToOdoo } from '@/lib/commerce/store'

/** POST /api/orders/[id]/odoo (agents) → { odoo_order_id, name, url }: sends the order to Odoo as a quotation (once). */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const res = await exportOrderToOdoo(guard.ctx.workspace, id)
  if (!res.ok) return NextResponse.json(res, { status: res.error === 'order_not_found' || res.error === 'not_connected' ? 404 : 502 })
  return NextResponse.json(res)
}
