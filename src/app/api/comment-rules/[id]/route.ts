import { NextResponse } from 'next/server'
import { AUTOMATION_LIMIT, canActivateAutomation } from '@/lib/billing/automation-limit'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { parseRuleInput } from '@/lib/comments/model'
import { fitRuleToChannel } from '@/lib/comments/server'

type Ctx = { params: Promise<{ id: string }> }

/** PATCH /api/comment-rules/:id — `{ enabled }` alone toggles the rule; anything else replaces it. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })

  const now = new Date()
  // Free plan: at most 2 active automations in total (turning this rule on).
  if (body.enabled !== false) {
    const current = await db.comment_rules.findFirst({ where: { id }, select: { enabled: true } })
    if (current && !current.enabled && !(await canActivateAutomation(workspace.id, { kind: 'comment_rule', id }))) return NextResponse.json({ error: AUTOMATION_LIMIT }, { status: 402 })
  }
  if (Object.keys(body).length === 1 && typeof body.enabled === 'boolean') {
    const r = await db.comment_rules.updateMany({ where: { id }, data: { enabled: body.enabled, updated_at: now } })
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const parsed = parseRuleInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  if (parsed.rule.channel_id && !isUuid(parsed.rule.channel_id)) return NextResponse.json({ error: 'channel' }, { status: 400 })
  const fitted = await fitRuleToChannel(workspace.id, parsed.rule)
  if (!fitted.ok) return NextResponse.json({ error: fitted.error }, { status: 400 })
  const { rule } = fitted
  const r = await db.comment_rules.updateMany({
    where: { id },
    data: {
      ...rule,
      post_id: rule.channel_id ? rule.post_id : null,
      // Saving it with an account (or "every account") attaches it again.
      detached_channel_type: null,
      detached_external_id: null,
      updated_at: now,
    },
  })
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}

/** DELETE /api/comment-rules/:id — the log of answered comments stays. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const r = await guard.ctx.db.comment_rules.deleteMany({ where: { id } })
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}
