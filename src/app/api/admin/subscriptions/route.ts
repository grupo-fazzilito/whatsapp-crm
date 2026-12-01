import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { adminSubscriptions } from '@/lib/billing/admin-subscriptions'

/** GET /api/admin/subscriptions → every business with its plan, renewal and cancellation. */
export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ rows: await adminSubscriptions(), now: new Date().toISOString() })
}
