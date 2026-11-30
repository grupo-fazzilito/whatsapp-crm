import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { issueInvoice } from '@/lib/commerce/nubefact'
import type { CustomerDocType } from '@/lib/commerce/nubefact-calc'

type Ctx = { params: Promise<{ id: string }> }
const DOC_TYPES = new Set<CustomerDocType>(['6', '1', '4', '7', '-'])

/**
 * GET  /api/orders/[id]/invoices → { invoices, nubefact, odoo, odoo_order_id, external_url, external_source } — any member
 * POST /api/orders/[id]/invoices { doc_type: 'boleta'|'factura', customer: { doc_type, doc_number, name, address, email }, send } (agents)
 *   → { invoice, sent } | 400 { error: 'invalid', issues } | 502 { error: 'nubefact', message }
 *   Issues the receipt through the business's Nubefact account and, when asked, sends its PDF in the chat.
 */
export async function GET(_request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const ws = guard.ctx.workspace.id
  const [invoices, connected, order] = await Promise.all([
    prisma.e_invoices.findMany({ where: { workspace_id: ws, order_id: id }, orderBy: { created_at: 'desc' } }),
    prisma.business_integrations.findMany({ where: { workspace_id: ws, provider: { in: ['nubefact', 'odoo'] }, status: { not: 'paused' } }, select: { provider: true } }),
    guard.ctx.db.orders.findFirst({ where: { id }, select: { odoo_order_id: true, external_url: true, external_source: true, customer_name: true, customer_document: true, customer_email: true, address: true } }),
  ])
  if (!order) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const has = (p: string) => connected.some((c) => c.provider === p)
  return NextResponse.json({ invoices, nubefact: has('nubefact'), odoo: has('odoo'), ...order })
}

export async function POST(request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'order_not_found' }, { status: 404 })
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const c = (b?.customer ?? {}) as Record<string, unknown>
  const docType = b?.doc_type === 'factura' ? 'factura' : b?.doc_type === 'boleta' ? 'boleta' : null
  const custType = String(c.doc_type ?? '-') as CustomerDocType
  if (!docType || !DOC_TYPES.has(custType)) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
  const res = await issueInvoice({
    workspace: guard.ctx.workspace,
    orderId: id,
    userId: guard.ctx.user.id,
    docType,
    customer: { docType: custType, docNumber: text(c.doc_number, 15), name: text(c.name, 100) ?? '', address: text(c.address, 100), email: text(c.email, 200) },
    sendToCustomer: b?.send !== false,
  })
  if (!res.ok) {
    const status = res.error === 'nubefact' ? 502 : res.error === 'order_not_found' ? 404 : 400
    return NextResponse.json(res, { status })
  }
  return NextResponse.json({ invoice: res.invoice, sent: res.sent })
}
