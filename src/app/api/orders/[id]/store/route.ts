import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { PROVIDER_CAPS, STORE_PROVIDERS, type StoreProvider } from '@/lib/commerce/types'
import { pushOrderToStore } from '@/lib/commerce/sync'
import { odooOrderUrl } from '@/lib/commerce/adapters/odoo'

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET  /api/orders/[id]/store → { push_to: provider | null, odoo, odoo_order_id, odoo_url, external_source, external_id, external_url, source } — any member
 * POST /api/orders/[id]/store (agents) → { external_id, reference, url }: sends the order to the connected store that takes orders (WooCommerce).
 */
export async function GET(_request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const [order, connected] = await Promise.all([
    guard.ctx.db.orders.findFirst({ where: { id }, select: { source: true, odoo_order_id: true, external_source: true, external_id: true, external_url: true } }),
    prisma.business_integrations.findMany({ where: { workspace_id: guard.ctx.workspace.id, status: { not: 'paused' } }, select: { provider: true, config: true } }),
  ])
  if (!order) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const pushTo = connected.map((c) => c.provider).find((p) => (STORE_PROVIDERS as readonly string[]).includes(p) && PROVIDER_CAPS[p as StoreProvider].pushOrders) ?? null
  const odoo = connected.find((c) => c.provider === 'odoo')
  const odooUrl = odoo && order.odoo_order_id ? odooOrderUrl((odoo.config ?? {}) as Record<string, unknown>, Number(order.odoo_order_id)) : null
  return NextResponse.json({ push_to: pushTo, odoo: !!odoo, odoo_url: odooUrl, ...order })
}

export async function POST(_request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const res = await pushOrderToStore(guard.ctx.workspace.id, id)
  if (!res.ok) return NextResponse.json(res, { status: res.error === 'order_not_found' || res.error === 'not_connected' ? 404 : res.error === 'from_store' ? 409 : 502 })
  return NextResponse.json({ external_id: res.externalId, reference: res.reference, url: res.url })
}
