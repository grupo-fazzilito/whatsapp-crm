import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { checkRateLimit } from '@/lib/rate-limit'
import { memberActor } from '@/lib/mcp/auth'
import { verifyPending } from '@/lib/assistant/pending'
import { collectTools } from '@/lib/assistant/tools'

export const maxDuration = 60

/**
 * POST /api/assistant/confirm { token, lang } — runs a change Marian prepared,
 * once the person confirms it. The token must be theirs, for this business
 * and recent; the tool must still be one they may use (role re-checked).
 * No credit (the question already paid; tools charge their own, e.g. a message
 * sent to a customer).
 * → 200 { ok, result } | 400 expired | 403 forbidden
 */
export async function POST(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { user, workspace } = guard.ctx

  const limit = checkRateLimit(`assistant-confirm:${user.id}`, { limit: 20, windowMs: 60_000 })
  if (!limit.success) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })

  const body = (await request.json().catch(() => null)) as { token?: unknown; lang?: unknown } | null
  const pending = typeof body?.token === 'string' ? verifyPending(body.token, user.id, workspace.id) : null
  if (!pending) return NextResponse.json({ error: 'expired' }, { status: 400 })

  const actor = await memberActor(user.id, workspace.id, { requireMcp: false })
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const tools = await collectTools(actor, body?.lang === 'en' ? 'en' : 'es')
  const tool = tools.find((t) => t.name === pending.tool && t.write)
  if (!tool) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  try {
    const result = await tool.run(pending.args)
    const ok = !result.startsWith('ERROR:')
    return NextResponse.json({ ok, result: ok ? result.slice(0, 2000) : result.slice(7, 600).trim() })
  } catch (err) {
    console.error('[assistant] confirm failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ ok: false, result: null }, { status: 500 })
  }
}
