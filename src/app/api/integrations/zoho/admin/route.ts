import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { maskedZohoSettings, updateZohoSettings } from '@/lib/integrations/zoho/config'

// Platform Zoho CRM app (Superadmin → Ajustes → Integraciones). The secret is write-only.

export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await maskedZohoSettings())
}

const ID_RE = /^[A-Za-z0-9._-]{8,200}$/

export async function PUT(req: NextRequest) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  const update: { client_id?: string | null; client_secret?: string | null } = {}
  for (const k of ['client_id', 'client_secret'] as const) {
    if (!(k in body)) continue
    const v = body[k]
    if (v === null || (k === 'client_id' && v === '')) update[k] = null
    else if (typeof v === 'string' && v.trim()) {
      if (!ID_RE.test(v.trim())) return NextResponse.json({ error: `invalid ${k}` }, { status: 400 })
      update[k] = v.trim()
    }
  }
  const user = await getSessionUser()
  await updateZohoSettings(update, user?.id ?? null)
  return NextResponse.json(await maskedZohoSettings())
}
