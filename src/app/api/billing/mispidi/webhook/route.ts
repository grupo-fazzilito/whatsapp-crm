import { NextResponse } from 'next/server'
import { mispidiConfig, noticeSessionId, verifyWebhook } from '@/lib/billing/mispidi'
import { handleSessionNotice } from '@/lib/billing/ve-purchases'

/**
 * POST /api/billing/mispidi/webhook — Mispidi's payment notices (Venezuela).
 * The signature is checked, then the session's status is read back from
 * Mispidi before any credit is granted. Unknown events get a 200 (Mispidi
 * retries the others with the same idempotency key; settling is idempotent).
 */
export async function POST(request: Request) {
  const cfg = mispidiConfig()
  if (!cfg) return NextResponse.json({ error: 'not configured' }, { status: 503 })
  const raw = await request.text()
  if (!verifyWebhook(cfg.webhookSecret, raw, request.headers.get('spidi-signature'), request.headers.get('spidi-timestamp'))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 })
  }
  let body: { event?: string; data?: unknown } | null = null
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ ok: true })
  }
  // Mispidi sends { event, data: { session_payment: { id } } }.
  const sessionId = noticeSessionId(body)
  if (!sessionId || !String(body?.event ?? '').startsWith('payment_session.')) return NextResponse.json({ ok: true })
  try {
    const status = await handleSessionNotice(sessionId)
    return NextResponse.json({ ok: true, status })
  } catch (err) {
    // Mispidi retries: reading the status back failed this time.
    console.error('[mispidi] webhook failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'retry' }, { status: 500 })
  }
}
