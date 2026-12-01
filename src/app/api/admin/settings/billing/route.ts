import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { normalizeBilling, type BillingSettings } from '@/lib/billing/pricing'
import { getBillingSettings, saveBillingSettings } from '@/lib/billing/settings'
import { culqiConfig } from '@/lib/billing/culqi'

// Platform admin: the plan's prices and the credit rules. Culqi's keys live in
// the environment (CULQI_*); this only says whether they are set.

async function view() {
  const culqi = culqiConfig()
  // Test keys (pk_test_) charge nothing: handy while Culqi reviews the site.
  return { billing: await getBillingSettings(), culqi: culqi ? (culqi.publicKey.startsWith('pk_live_') ? 'live' : 'test') : null }
}

export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await view())
}

export async function PUT(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { billing?: Partial<BillingSettings> } | null
  if (!body?.billing || typeof body.billing !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  const user = await getSessionUser()
  const current = await getBillingSettings()
  await saveBillingSettings(
    normalizeBilling({
      ...current,
      ...body.billing,
      action_costs: { ...current.action_costs, ...(body.billing.action_costs ?? {}) },
      subscription: { ...current.subscription, ...(body.billing.subscription ?? {}) },
    }),
    user?.id ?? null,
  )
  return NextResponse.json(await view())
}
