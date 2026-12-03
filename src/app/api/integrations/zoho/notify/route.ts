import { after, NextResponse } from 'next/server'
import { handleNotification, processWorkspace } from '@/lib/integrations/zoho/sync'

/**
 * POST — Zoho CRM Notification (Watch) callbacks for Leads, Contacts and
 * Deals. Verified by the channel's token; queued and applied right after.
 */
export async function POST(request: Request) {
  const raw = await request.text()
  if (raw.length > 1_000_000) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  const r = await handleNotification(body)
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: r.reason === 'token' ? 401 : 400 })
  if (r.workspaceId && !r.reason) {
    const ws = r.workspaceId
    after(() => processWorkspace(ws).catch((e) => console.error('[zoho] notify processing failed:', e instanceof Error ? e.message : e)))
  }
  return NextResponse.json({ ok: true })
}
