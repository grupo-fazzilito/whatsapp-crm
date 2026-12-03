import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { recordManualPayment } from '@/lib/billing/manual-plans'

/** POST /api/admin/special-plans/dues/:id → the transfer for this month arrived (invoice + SUNAT receipt). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const user = await getSessionUser()
  const r = await recordManualPayment((await params).id, user?.id ?? null)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === 'not_found' ? 404 : 409 })
  return NextResponse.json(r)
}
