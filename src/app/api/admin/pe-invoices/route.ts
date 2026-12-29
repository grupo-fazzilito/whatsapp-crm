import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { peruInvoices, peruInvoicesCsv } from '@/lib/billing/sunat/admin-list'
import { retryReceipt } from '@/lib/billing/sunat/receipts'

/**
 * Superadmin → Facturación Perú.
 * GET ?month=YYYY-MM[&format=csv] → the month's Peru charges with their SUNAT receipt
 * POST { invoice_id } → issue it now (no receipt yet) or try again (error / rejected)
 */
export async function GET(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const url = new URL(request.url)
  const month = url.searchParams.get('month') ?? new Date().toISOString().slice(0, 7)
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
  const data = await peruInvoices(month)
  if (url.searchParams.get('format') === 'csv') {
    return new Response(peruInvoicesCsv(data.rows), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="facturacion-peru-${month}.csv"` },
    })
  }
  // Sandbox charges (no real money) stay in the list but not in the totals.
  const real = data.rows.filter((r) => !r.test)
  const accepted = real.filter((r) => r.status === 'accepted')
  const counts: Record<string, number> = {}
  for (const r of data.rows) counts[r.status] = (counts[r.status] ?? 0) + 1
  return NextResponse.json({
    month,
    enabled: data.enabled,
    since: data.since,
    rows: data.rows,
    counts,
    totals: { charges: real.length, charged_cents: real.reduce((s, r) => s + r.amount_cents, 0), accepted: accepted.length, accepted_cents: accepted.reduce((s, r) => s + r.amount_cents, 0) },
  })
}

export async function POST(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { invoice_id?: unknown } | null
  if (typeof body?.invoice_id !== 'string' || !body.invoice_id) return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  await retryReceipt(body.invoice_id)
  return NextResponse.json({ ok: true })
}
