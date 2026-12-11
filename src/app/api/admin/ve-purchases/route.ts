import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { adminPurchases, purchasesCsv } from '@/lib/billing/ve-purchases-admin'

/**
 * GET /api/admin/ve-purchases?month=YYYY-MM[&format=csv] (platform admin) →
 * Venezuela's credit purchases of the month; the CSV (paid only) is for the
 * allied company that issues the invoices.
 */
export async function GET(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const url = new URL(request.url)
  const month = url.searchParams.get('month') ?? new Date().toISOString().slice(0, 7)
  if (!/^\d{4}-\d{2}$/.test(month)) return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
  const rows = await adminPurchases(month)
  if (url.searchParams.get('format') === 'csv') {
    return new Response(purchasesCsv(rows), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="compras-venezuela-${month}.csv"` },
    })
  }
  const paid = rows.filter((r) => r.status === 'paid')
  return NextResponse.json({
    month,
    purchases: rows,
    totals: { paid: paid.length, credits: paid.reduce((s, r) => s + r.credits, 0), usd: Math.round(paid.reduce((s, r) => s + r.amount_usd, 0) * 100) / 100 },
  })
}
