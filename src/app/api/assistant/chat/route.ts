import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { checkRateLimit } from '@/lib/rate-limit'
import { LlmUnavailableError } from '@/lib/ai/llm'
import { memberActor } from '@/lib/mcp/auth'
import { runAssistant, type ChatLine } from '@/lib/assistant/engine'
import { assistantMayAsk, chargeAssistantQuestion } from '@/lib/assistant/billing'

export const maxDuration = 120

/**
 * POST /api/assistant/chat { messages: [{role, content}], lang } — one
 * question to Marian, as the person asking (any active member). Free with a
 * paid plan; 1 `assistant` credit per question on the free plan.
 * → 200 { reply, pending, links } | 402 no_credits | 429 rate_limited | 503 ai_unavailable
 */
export async function POST(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { user, workspace } = guard.ctx

  const limit = checkRateLimit(`assistant:${user.id}`, { limit: 20, windowMs: 60_000 })
  if (!limit.success) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })

  const body = (await request.json().catch(() => null)) as { messages?: unknown; lang?: unknown } | null
  const history: ChatLine[] = (Array.isArray(body?.messages) ? body.messages : [])
    .filter((m): m is ChatLine => !!m && typeof m === 'object' && ((m as ChatLine).role === 'user' || (m as ChatLine).role === 'assistant') && typeof (m as ChatLine).content === 'string' && !!(m as ChatLine).content.trim())
    .slice(-20)
  if (history.at(-1)?.role !== 'user') return NextResponse.json({ error: 'invalid_request' }, { status: 400 })
  const locale = body?.lang === 'en' ? 'en' : 'es'

  const actor = await memberActor(user.id, workspace.id, { requireMcp: false })
  if (!actor) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  const may = await assistantMayAsk(workspace.id)
  if (!may.ok) return NextResponse.json({ error: 'no_credits' }, { status: 402 })

  try {
    const result = await runAssistant({ actor, locale, history })
    await chargeAssistantQuestion(workspace.id, may.free)
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    if (err instanceof LlmUnavailableError) {
      console.warn('[assistant] AI unavailable:', err.message.slice(0, 300))
      return NextResponse.json({ error: 'ai_unavailable' }, { status: 503 })
    }
    console.error('[assistant] failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'failed' }, { status: 500 })
  }
}
