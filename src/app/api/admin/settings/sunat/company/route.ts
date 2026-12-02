import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { getSunatCompany, updateSunatCompany, type CompanyResult } from '@/lib/billing/sunat/company'

/**
 * Whasalia's company in api-sunat (Superadmin → Comprobantes SUNAT).
 * GET → its data and certificate status. POST multipart { certificado, certificado_password,
 * usuario_sol, clave_sol, razon_social, …, modo_produccion } → sent straight to api-sunat, nothing kept here.
 */
const reply = (r: CompanyResult) =>
  r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.error, errors: r.errors ?? null }, { status: r.status })

export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return reply(await getSunatCompany())
}

export async function POST(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  return reply(await updateSunatCompany(form))
}
