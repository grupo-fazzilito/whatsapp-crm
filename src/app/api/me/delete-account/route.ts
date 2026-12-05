import { NextResponse } from 'next/server'
import { getSessionUser, type AppUser } from '@/lib/auth/session'
import { hasPassword, passwordMatches } from '@/lib/auth/users'
import { isPlatformAdminUser } from '@/lib/admin/platform-admins'
import { checkRateLimit } from '@/lib/rate-limit'
import { CONFIRM_WORDS, cancelAccountDeletion, deletionPreview, pendingDeletion, requestAccountDeletion } from '@/lib/account/deletion'

// «Eliminar cuenta» (Ajustes → Perfil). Only for the signed-in person,
// about their own account; never for platform admins nor while a platform
// admin has opened the account.
//   GET    → what would be deleted / left, whether a password is asked, the pending date
//   POST   { password?, confirm } → delete in 2 days
//   DELETE → «Cancelar eliminación»

type Guard = { ok: true; user: AppUser } | { ok: false; response: NextResponse }

async function guard(): Promise<Guard> {
  const user = await getSessionUser()
  if (!user) return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (user.impersonatedBy) {
    return { ok: false, response: NextResponse.json({ error: 'Solo la persona dueña de la cuenta puede eliminarla, no desde «Entrar como cliente».', code: 'impersonated' }, { status: 403 }) }
  }
  if (await isPlatformAdminUser({ id: user.id, email: user.email })) {
    return { ok: false, response: NextResponse.json({ error: 'Una cuenta de administrador de la plataforma no se puede eliminar desde aquí.', code: 'platform_admin' }, { status: 403 }) }
  }
  return { ok: true, user }
}

export async function GET() {
  const g = await guard()
  if (!g.ok) return g.response
  const [preview, password, pending] = await Promise.all([deletionPreview(g.user.id), hasPassword(g.user.id), pendingDeletion(g.user.id)])
  return NextResponse.json({ ...preview, has_password: password, delete_after: pending?.toISOString() ?? null })
}

export async function POST(request: Request) {
  const g = await guard()
  if (!g.ok) return g.response
  const limit = checkRateLimit(`account-delete:${g.user.id}`, { limit: 5, windowMs: 15 * 60_000 })
  if (!limit.success) return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.', code: 'too_many_attempts' }, { status: 429 })

  const body = (await request.json().catch(() => ({}))) as { password?: unknown; confirm?: unknown }
  const confirm = typeof body.confirm === 'string' ? body.confirm.trim().toUpperCase() : ''
  if (!CONFIRM_WORDS.includes(confirm)) return NextResponse.json({ error: 'Escribe ELIMINAR para confirmar.', code: 'confirm_required' }, { status: 400 })
  // Accounts with a password confirm with it; Google / Facebook-only accounts by typing the word.
  if (await hasPassword(g.user.id)) {
    if (typeof body.password !== 'string' || !body.password) return NextResponse.json({ error: 'Escribe tu contraseña.', code: 'password_required' }, { status: 400 })
    if (!(await passwordMatches(g.user.id, body.password))) return NextResponse.json({ error: 'La contraseña no es correcta.', code: 'wrong_password' }, { status: 403 })
  }

  const out = await requestAccountDeletion(g.user.id)
  return NextResponse.json({ ok: true, delete_after: out.deleteAfter.toISOString(), emailed: out.emailed })
}

export async function DELETE() {
  const g = await guard()
  if (!g.ok) return g.response
  const cancelled = await cancelAccountDeletion(g.user.id)
  return NextResponse.json({ ok: true, cancelled })
}
