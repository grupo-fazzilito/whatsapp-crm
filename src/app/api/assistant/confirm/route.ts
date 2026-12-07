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
 * Runs every change of the token in order.
 * → 200 { ok, done, total, result: errors | null } | 400 expired | 403 forbidden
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
  const run = pending.map((a) => ({ ...a, tool: tools.find((t) => t.name === a.tool && t.write) }))
  if (run.some((a) => !a.tool)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  // One by one, so a failure says which change it was and the rest still run.
  let done = 0
  const errors: string[] = []
  for (const a of run) {
    try {
      const result = await a.tool!.run(a.args)
      if (result.startsWith('ERROR:')) errors.push(`${a.tool!.title}: ${result.slice(7, 300).trim()}`)
      else done += 1
    } catch (err) {
      console.error('[assistant] confirm failed:', a.tool!.name, err instanceof Error ? err.message : err)
      errors.push(a.tool!.title)
    }
  }
  return NextResponse.json({ ok: errors.length === 0, done, total: run.length, result: errors.length ? errors.join('\n').slice(0, 1500) : null })
}
