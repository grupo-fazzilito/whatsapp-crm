import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { siteUrl } from '@/lib/integrations/google/endpoints'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { listPurchases, startPurchase } from '@/lib/billing/ve-purchases'

const ERRORS: Record<string, { status: number; message: string }> = {
  not_venezuela: { status: 400, message: 'La compra de créditos es para negocios de Venezuela.' },
  invalid_credits: { status: 400, message: 'Elige de 1,000 en 1,000 créditos (mínimo 1,000).' },
  not_configured: { status: 503, message: 'Los pagos con Mispidi aún no están activos. Escríbenos a soporte.' },
  test_off: { status: 503, message: 'El modo de prueba de Mispidi no está activo.' },
  gateway: { status: 502, message: 'Mispidi no respondió. Intenta de nuevo en unos minutos.' },
  not_found: { status: 404, message: 'Negocio no encontrado.' },
}

/** GET /api/billing/purchases (admins) → the business's credit purchases (Venezuela), newest first. */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  return NextResponse.json({ purchases: await listPurchases(guard.ctx.workspace.id) })
}

/** POST /api/billing/purchases { credits, test? } (admins, Venezuela) → { id, payment_url } of Mispidi's payment page. `test` uses Mispidi's sandbox. */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace.id
  const limit = checkRateLimit(`purchase:${ws}`, { limit: 10, windowMs: 60 * 60_000 })
  if (!limit.success) return rateLimitResponse(limit)
  const body = (await request.json().catch(() => null)) as { credits?: unknown; test?: unknown } | null
  const test = body?.test === true
  const r = await startPurchase(ws, body?.credits, guard.ctx.user.id, siteUrl(), { test })
  if (!r.ok) {
    const e = (test && r.error === 'not_configured' ? ERRORS.test_off : ERRORS[r.error]) ?? ERRORS.gateway
    return NextResponse.json({ error: e.message, code: r.error }, { status: e.status })
  }
  return NextResponse.json({ id: r.id, payment_url: r.payment_url })
}
