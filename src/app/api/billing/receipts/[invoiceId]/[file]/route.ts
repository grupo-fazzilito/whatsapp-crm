import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { receiptFile } from '@/lib/billing/sunat/receipts'

const TYPES = { pdf: 'application/pdf', xml: 'text/xml', cdr: 'application/zip' } as const
const EXT = { pdf: 'pdf', xml: 'xml', cdr: 'zip' } as const

/** GET /api/billing/receipts/{invoiceId}/{pdf|xml|cdr} (admins) → the SUNAT boleta / factura of one of the business's charges. */
export async function GET(_req: Request, ctx: { params: Promise<{ invoiceId: string; file: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { invoiceId, file } = await ctx.params
  if (!(file in TYPES)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const f = file as keyof typeof TYPES
  const res = await receiptFile(guard.ctx.workspace.id, invoiceId, f).catch((err) => {
    console.error('[sunat] download failed:', err instanceof Error ? err.message : err)
    return null
  })
  if (!res) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const name = `${(res.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] ?? `comprobante-whasalia.${EXT[f]}`).replace(/[^\w.-]/g, '_')}`
  return new Response(res.body, {
    headers: { 'Content-Type': TYPES[f], 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' },
  })
}
