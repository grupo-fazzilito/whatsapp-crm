import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { refreshInvoice, sendPdf } from '@/lib/commerce/nubefact'

/**
 * POST /api/orders/[id]/invoices/[invoiceId] { action: 'send' | 'refresh' } (agents)
 *   send    → { sent }: the PDF again in the order's chat
 *   refresh → { invoice }: asks Nubefact for the SUNAT status
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; invoiceId: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id, invoiceId } = await params
  if (!isUuid(id) || !isUuid(invoiceId)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const ws = guard.ctx.workspace.id
  const inv = await prisma.e_invoices.findFirst({ where: { id: invoiceId, order_id: id, workspace_id: ws } })
  if (!inv) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const b = (await request.json().catch(() => null)) as { action?: unknown } | null
  if (b?.action === 'send') {
    const order = await guard.ctx.db.orders.findFirst({ where: { id }, select: { conversation_id: true } })
    return NextResponse.json({ sent: await sendPdf(ws, order?.conversation_id ?? null, inv.id, guard.ctx.user.id) })
  }
  try {
    return NextResponse.json({ invoice: await refreshInvoice(ws, inv.id) })
  } catch (err) {
    return NextResponse.json({ error: 'nubefact', message: err instanceof Error ? err.message : String(err) }, { status: 502 })
  }
}
