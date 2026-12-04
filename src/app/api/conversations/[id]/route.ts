import { after, NextResponse } from 'next/server'
import type { Prisma } from '@/generated/prisma/client'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { isPriority } from '@/lib/inbox/priority'
import {
  contactNameOf,
  markAssigned,
  memberNames,
  notify,
  recordEvent,
  teamOf,
} from '@/lib/inbox/server'
import { notificationText } from '@/lib/inbox/texts'
import { cleanReason } from '@/lib/inbox/close-reasons'
import { maybeSendCsat } from '@/lib/inbox/csat'
import { emitConversationAssigned } from '@/lib/automations/events'

/**
 * PATCH /api/conversations/[id]
 * Body (all optional):
 *   assigned_agent_id: string | null — auth user id of an active member, null unassigns
 *   status: 'open' | 'pending' | 'closed'   ('closed' is shown as "Resuelta")
 *   ai_paused_until: 'pause' | 'resume'
 *     'pause'  → AI quiet for 12 h; also assigns the conversation to the
 *                caller unless assigned_agent_id is given explicitly.
 *     'resume' → hands the conversation back to the AI agent.
 *   ai_agent_id: string | null — AI agent that owns this conversation
 *     (an enabled agent of the workspace); null = fall back to the
 *     channel's routing (welcome menu / channel agent).
 *   priority: 'low' | 'normal' | 'high' | 'urgent'
 *   team_id: string | null — team of the workspace
 *   close_reason: string | null — why it was resolved (with status 'closed'; kept on the
 *     conversation and in the 'resolved' event, which the reports count)
 * Any member (agent role) may call it. Changes of status, assignee and
 * priority are recorded in conversation_events; a new assignee gets a
 * notification. Returns { conversation }.
 */

const AI_PAUSE_HOURS = 12
const STATUSES = new Set(['open', 'pending', 'closed'])

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx

  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'La conversación no es válida.' }, { status: 400 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'La solicitud no es válida.' }, { status: 400 })
  }

  const current = await db.conversations.findFirst({
    select: { id: true, status: true, assigned_agent_id: true, priority: true, team_id: true },
    where: { id, workspace_id: workspace.id },
  })
  if (!current) return NextResponse.json({ error: 'No encontramos la conversación.' }, { status: 404 })

  const update: Record<string, unknown> = {}

  if ('status' in body) {
    if (typeof body.status !== 'string' || !STATUSES.has(body.status)) {
      return NextResponse.json({ error: 'status must be open, pending or closed' }, { status: 400 })
    }
    update.status = body.status
    if (body.status === 'closed' && current.status !== 'closed') {
      update.resolved_at = new Date().toISOString()
      update.resolved_by = user.id
      update.close_reason = cleanReason(body.close_reason)
      // Resolved: nobody is waiting for a person any more.
      update.needs_human_since = null
    } else if (body.status !== 'closed' && current.status === 'closed') {
      update.resolved_at = null
      update.resolved_by = null
      update.close_reason = null
    }
  }

  if ('priority' in body) {
    if (!isPriority(body.priority)) {
      return NextResponse.json({ error: 'priority must be low, normal, high or urgent' }, { status: 400 })
    }
    update.priority = body.priority
  }

  if ('ai_paused_until' in body) {
    if (body.ai_paused_until === 'pause') {
      update.ai_paused_until = new Date(Date.now() + AI_PAUSE_HOURS * 3600_000).toISOString()
      if (!('assigned_agent_id' in body)) update.assigned_agent_id = user.id
    } else if (body.ai_paused_until === 'resume') {
      update.ai_paused_until = null
      // Back to the AI: it no longer waits for a person.
      update.needs_human_since = null
    } else {
      return NextResponse.json({ error: "ai_paused_until must be 'pause' or 'resume'" }, { status: 400 })
    }
  }

  if ('assigned_agent_id' in body) {
    const agentId = body.assigned_agent_id
    if (agentId === null) {
      update.assigned_agent_id = null
    } else if (typeof agentId === 'string' && isUuid(agentId)) {
      // Only active members of this workspace can be assigned.
      const member = await db.workspace_members.findFirst({
        select: { user_id: true },
        where: { workspace_id: workspace.id, user_id: agentId, status: 'active' },
      })
      if (!member) {
        return NextResponse.json({ error: 'Esa persona no es miembro de este negocio.' }, { status: 400 })
      }
      update.assigned_agent_id = agentId
    } else {
      return NextResponse.json({ error: 'assigned_agent_id must be a user id or null' }, { status: 400 })
    }
  }

  if ('team_id' in body) {
    const teamId = body.team_id
    if (teamId === null) update.team_id = null
    else if (typeof teamId === 'string' && isUuid(teamId) && (await teamOf(workspace.id, teamId))) update.team_id = teamId
    else return NextResponse.json({ error: 'team_id must be a team of this workspace or null' }, { status: 400 })
  }

  if ('ai_agent_id' in body) {
    const aiAgentId = body.ai_agent_id
    if (aiAgentId === null) {
      update.ai_agent_id = null
    } else if (typeof aiAgentId === 'string' && isUuid(aiAgentId)) {
      const agent = await db.ai_agents.findFirst({
        select: { id: true },
        where: { workspace_id: workspace.id, id: aiAgentId, enabled: true },
      })
      if (!agent) {
        return NextResponse.json({ error: 'El agente IA no existe o está desactivado en este negocio.' }, { status: 400 })
      }
      update.ai_agent_id = aiAgentId
    } else {
      return NextResponse.json({ error: 'ai_agent_id must be an agent id or null' }, { status: 400 })
    }
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: 'No hay nada que actualizar.' }, { status: 400 })
  }
  update.updated_at = new Date().toISOString()

  let data
  try {
    const [row] = await db.conversations.updateManyAndReturn({
      where: { id, workspace_id: workspace.id },
      data: update as Prisma.conversationsUpdateManyMutationInput,
    })
    data = row ?? null
  } catch (err) {
    console.error('[conversations/patch] update failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'No se pudo actualizar la conversación.' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: 'No encontramos la conversación.' }, { status: 404 })

  // Timeline + notifications (best effort).
  const base = { workspaceId: workspace.id, conversationId: id, fromUser: user.id }
  if ('status' in update && update.status !== current.status) {
    if (update.status === 'closed') {
      const reason = (update.close_reason as string | null | undefined) ?? null
      await recordEvent({ ...base, type: 'resolved', note: reason, data: reason ? { reason } : {} })
      // Satisfaction survey to the customer, when the business turned it on.
      after(() =>
        maybeSendCsat({ workspaceId: workspace.id, conversationId: id, resolvedBy: user.id, reason, locale: workspace.locale }).catch((err) =>
          console.error('[conversations/patch] csat failed:', err instanceof Error ? err.message : err),
        ),
      )
    }
    else if (current.status === 'closed') await recordEvent({ ...base, type: 'reopened' })
  }
  if ('priority' in update && update.priority !== current.priority) {
    await recordEvent({ ...base, type: 'priority', data: { from: current.priority, to: update.priority } })
  }
  if ('assigned_agent_id' in update && update.assigned_agent_id !== current.assigned_agent_id) {
    const to = update.assigned_agent_id as string | null
    if (to) {
      await recordEvent({ ...base, type: 'assigned', toUser: to })
      await markAssigned(workspace.id, to)
      void emitConversationAssigned({ workspaceId: workspace.id, conversationId: id, agentId: to, previousAgentId: current.assigned_agent_id, contactId: data.contact_id })
      if (to !== user.id) {
        const [names, contact] = await Promise.all([memberNames([user.id]), contactNameOf(id)])
        await notify([
          {
            workspaceId: workspace.id,
            userId: to,
            type: 'assigned',
            title: notificationText(workspace.locale, 'assigned', { actor: names.get(user.id) || notificationText(workspace.locale, 'someone') }),
            body: contact,
            conversationId: id,
            actorId: user.id,
          },
        ])
      }
    } else {
      await recordEvent({ ...base, type: 'unassigned', data: { previous: current.assigned_agent_id } })
    }
  }

  return NextResponse.json({ conversation: data })
}
