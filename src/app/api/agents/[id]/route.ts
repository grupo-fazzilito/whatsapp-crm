import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { parseAgentInput } from '@/lib/ai/agent-input'
import { deleteAgent, updateAgent } from '@/lib/ai/agents-store'
import type { TenantDb } from '@/lib/db/tenant'

/**
 * GET    /api/agents/[id] → { agent, channels, knowledge } — agent (channels: those answered by this agent;
 *        knowledge: what the system already tells the agent, to show on the Training tab)
 * PATCH  /api/agents/[id] { …same fields as POST /api/agents, all optional } → { agent } — admin
 * DELETE /api/agents/[id] → { ok } — admin
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const [agent, channels, knowledge] = await Promise.all([
    guard.ctx.db.ai_agents.findFirst({ where: { id, workspace_id: guard.ctx.workspace.id } }),
    guard.ctx.db.channels.findMany({
      where: { workspace_id: guard.ctx.workspace.id, ai_agent_id: id },
      select: { id: true, name: true, type: true, display_handle: true },
    }),
    knowledgeOf(guard.ctx.db, id, guard.ctx.workspace),
  ])
  if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ agent, channels, knowledge })
}

/** How much business data the agent reads from the system on every reply. */
async function knowledgeOf(db: TenantDb, agentId: string, ws: { description: string | null; address: string | null; phone: string | null }) {
  const [hours, services, staff, products, faqs] = await Promise.all([
    db.business_hours.count({ where: { is_closed: false } }).catch(() => 0),
    db.services.count({ where: { is_active: true } }).catch(() => 0),
    db.staff.count({ where: { is_active: true } }).catch(() => 0),
    db.products.count({ where: { is_active: true } }).catch(() => 0),
    db.faqs.findMany({ select: { ai_agent_ids: true } }).catch(() => [] as { ai_agent_ids: string[] | null }[]),
  ])
  return {
    profile: !!(ws.description || ws.address || ws.phone),
    hours,
    services,
    staff,
    products,
    // FAQs limited to other agents don't count for this one.
    faqs: faqs.filter((f) => !f.ai_agent_ids?.length || f.ai_agent_ids.includes(agentId)).length,
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  const parsed = parseAgentInput(body, true)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  if (Object.keys(parsed.value).length === 0) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
  try {
    const agent = await updateAgent(guard.ctx.db, id, parsed.value)
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({ agent })
  } catch (err) {
    console.error('[agents] update failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Failed to update agent' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  try {
    if (!(await deleteAgent(guard.ctx.db, id))) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[agents] delete failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Failed to delete agent' }, { status: 500 })
  }
}
