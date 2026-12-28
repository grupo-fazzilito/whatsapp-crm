import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { getSessionUser } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { maskedSunatSettings, updateSunatSettings, type SunatSettingsUpdate } from '@/lib/billing/sunat/config'
import { checkSunatConnection } from '@/lib/billing/sunat/receipts'

/**
 * SUNAT receipts (Superadmin → Settings → Comprobantes SUNAT). The password is write-only.
 * The receipts themselves are listed in Superadmin → Facturación Perú (/api/admin/pe-invoices).
 * GET → settings + receipts by status
 * PUT { enabled, url, email, password, company_id, branch_id, serie_boleta, serie_factura }
 * POST { action: 'test' } → checks the connection
 */
async function view() {
  const [settings, counts] = await Promise.all([
    maskedSunatSettings(),
    prisma.sunat_receipts.groupBy({ by: ['status'], _count: { _all: true } }),
  ])
  return { ...settings, counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) }
}

export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await view())
}

export async function PUT(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  const u: SunatSettingsUpdate = {}
  if (typeof body.enabled === 'boolean') u.enabled = body.enabled
  if (typeof body.url === 'string') u.url = body.url
  if (typeof body.email === 'string') u.email = body.email
  if (body.password === null || typeof body.password === 'string') u.password = body.password as string | null
  for (const k of ['company_id', 'branch_id'] as const) if (body[k] != null && body[k] !== '') u[k] = Number(body[k])
  for (const k of ['serie_boleta', 'serie_factura'] as const) if (typeof body[k] === 'string') u[k] = body[k] as string
  const user = await getSessionUser()
  const r = await updateSunatSettings(u, user?.id ?? null)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
  return NextResponse.json(await view())
}

export async function POST(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null
  if (body?.action === 'test') return NextResponse.json(await checkSunatConnection())
  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
