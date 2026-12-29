import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { normalizeBilling, type BillingSettings } from '@/lib/billing/pricing'
import { getBillingSettings, saveBillingSettings } from '@/lib/billing/settings'
import { culqiKeys, defaultCulqiMode } from '@/lib/billing/culqi'
import { configFor } from '@/lib/billing/mispidi'

// Platform admin: the plan's prices (Peru), Venezuela's credit price and the
// credit rules. Culqi's and Mispidi's keys live in the environment (CULQI_*,
// MISPIDI_*); this only says whether they are set.

async function view() {
  // Test keys (pk_test_) charge nothing: handy while Culqi reviews the site.
  const mispidi = configFor(false)
  return {
    billing: await getBillingSettings(),
    /** The platform's mode (live once its keys are set) and which pairs are set; businesses marked «Culqi sandbox» use test. */
    culqi: defaultCulqiMode(),
    culqi_keys: { test: !!culqiKeys().test, live: !!culqiKeys().live },
    mispidi: mispidi ? (/sandbox|sim\./.test(mispidi.baseUrl) ? 'test' : 'live') : null,
    /** MISPIDI_TEST_* set: ?test=true pays on Mispidi's sandbox. */
    mispidi_test: !!configFor(true),
  }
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
      venezuela: { ...current.venezuela, ...(body.billing.venezuela ?? {}) },
    }),
    user?.id ?? null,
  )
  return NextResponse.json(await view())
}
