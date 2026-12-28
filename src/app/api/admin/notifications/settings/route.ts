import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { getSessionUser } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { COMPANY } from '@/lib/company'
import { disabledTypes, emailSettings, isAdminNotificationType, isEmailAddress } from '@/lib/admin/notifications'

const KEY = 'admin_notifications'

/** GET /api/admin/notifications/settings — platform admins. → { disabled, email, email_to } */
export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const row = await prisma.platform_settings.findUnique({ where: { key: KEY } })
  const mail = emailSettings(row?.value, COMPANY.email)
  return NextResponse.json({ disabled: disabledTypes(row?.value), email: mail.email, email_to: mail.emailTo })
}

/**
 * PUT /api/admin/notifications/settings { disabled?: type[], email?: boolean, email_to?: string }
 * Which events don't notify, and whether they also go out by email. Missing fields keep their value.
 */
export async function PUT(request: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { disabled?: unknown; email?: unknown; email_to?: unknown } | null
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  if (body.disabled !== undefined && !Array.isArray(body.disabled)) return NextResponse.json({ error: 'disabled must be a list' }, { status: 400 })
  if (body.email !== undefined && typeof body.email !== 'boolean') return NextResponse.json({ error: 'email must be true or false' }, { status: 400 })
  if (body.email_to !== undefined && !isEmailAddress(body.email_to)) return NextResponse.json({ error: 'invalid_email' }, { status: 400 })

  const row = await prisma.platform_settings.findUnique({ where: { key: KEY } })
  const current = emailSettings(row?.value, COMPANY.email)
  const disabled = Array.isArray(body.disabled) ? [...new Set(body.disabled.filter(isAdminNotificationType))] : disabledTypes(row?.value)
  const value = {
    disabled,
    email: typeof body.email === 'boolean' ? body.email : current.email,
    email_to: typeof body.email_to === 'string' ? body.email_to.trim() : current.emailTo,
  }
  const user = await getSessionUser()
  await prisma.platform_settings.upsert({
    where: { key: KEY },
    create: { key: KEY, value, updated_by: user?.id ?? null },
    update: { value, updated_by: user?.id ?? null, updated_at: new Date() },
  })
  return NextResponse.json(value)
}
