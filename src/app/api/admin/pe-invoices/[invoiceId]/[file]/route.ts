import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { prisma } from '@/lib/db/prisma'
import { receiptFile } from '@/lib/billing/sunat/receipts'

const TYPES = { pdf: 'application/pdf', xml: 'text/xml', cdr: 'application/zip' } as const
const EXT = { pdf: 'pdf', xml: 'xml', cdr: 'zip' } as const

/** GET /api/admin/pe-invoices/{invoiceId}/{pdf|xml|cdr} (superadmin) → the accepted SUNAT receipt of any business. */
export async function GET(_req: Request, ctx: { params: Promise<{ invoiceId: string; file: string }> }) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { invoiceId, file } = await ctx.params
  if (!(file in TYPES)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const f = file as keyof typeof TYPES
  const row = await prisma.sunat_receipts.findUnique({ where: { invoice_id: invoiceId }, select: { workspace_id: true } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const res = await receiptFile(row.workspace_id, invoiceId, f).catch((err) => {
    console.error('[sunat] admin download failed:', err instanceof Error ? err.message : err)
    return null
  })
  if (!res) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const name = (res.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] ?? `comprobante.${EXT[f]}`).replace(/[^\w.-]/g, '_')
  return new Response(res.body, {
    headers: { 'Content-Type': TYPES[f], 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' },
  })
}
