import { NextResponse } from 'next/server'
import { requireWorkspace, type WorkspaceContext } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { tenantDb } from '@/lib/db/tenant'
import { loadChannel } from '@/lib/channels/store'
import { findOrCreateConversationOnChannel } from '@/lib/messaging/conversations'
import { windowState } from '@/lib/automations/followup-rules'
import { emitConversationAssigned } from '@/lib/automations/events'

/**
 * A WhatsApp chat whose number was deleted or disconnected: carry on with
 * the same customer from a number that is connected.
 *
 * GET  /api/conversations/[id]/continue → { stuck, options: [{ channel_id,
 *      name, display_handle, conversation_id | null, taken }] }
 *      stuck: this chat's number is gone or not connected. conversation_id:
 *      the customer's chat on that number when one exists (taken: it exists
 *      but this member's inbox doesn't show it).
 * POST /api/conversations/[id]/continue { channel_id } → { conversation_id,
 *      window_open } — opens (or creates) the chat on that number. A new
 *      one keeps the old one's assignee, team and priority. window_open
 *      false: only a template can go out (the 24 h window is closed).
 *      403 { error: 'not_visible' } when that chat isn't in their inbox.
 */

type Params = { params: Promise<{ id: string }> }

async function source(ctx: WorkspaceContext, id: string) {
  const conv = await ctx.db.conversations.findFirst({
    where: { id },
    select: { id: true, contact_id: true, channel_id: true, channel_type: true, assigned_agent_id: true, team_id: true, priority: true },
  })
  if (!conv) return null
  const channel = conv.channel_id
    ? await ctx.db.channels.findFirst({ where: { id: conv.channel_id }, select: { id: true, type: true, status: true } })
    : null
  const type = channel?.type ?? conv.channel_type ?? 'whatsapp'
  const stuck = type === 'whatsapp' && (!channel || channel.status !== 'connected')
  return { conv, stuck }
}

/** The customer's chat on a channel, whoever's inbox it is in. */
async function existingOn(workspaceId: string, contactId: string, channelId: string) {
  return tenantDb(workspaceId).conversations.findFirst({
    where: { contact_id: contactId, channel_id: channelId },
    select: { id: true },
    orderBy: { created_at: 'asc' },
  })
}

export async function GET(_request: Request, { params }: Params) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const { ctx } = guard
  const src = await source(ctx, id)
  if (!src) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  if (!src.stuck) return NextResponse.json({ stuck: false, options: [] })

  const channels = await ctx.db.channels.findMany({
    where: { type: 'whatsapp', status: 'connected', ...(src.conv.channel_id ? { id: { not: src.conv.channel_id } } : {}) },
    select: { id: true, name: true, display_handle: true },
    orderBy: { created_at: 'asc' },
  })
  const options = await Promise.all(
    channels.map(async (c) => {
      const existing = await existingOn(ctx.workspace.id, src.conv.contact_id, c.id)
      const visible = existing ? !!(await ctx.db.conversations.findFirst({ where: { id: existing.id }, select: { id: true } })) : false
      return { channel_id: c.id, name: c.name, display_handle: c.display_handle, conversation_id: visible ? existing!.id : null, taken: !!existing && !visible }
    }),
  )
  return NextResponse.json({ stuck: true, options })
}

export async function POST(request: Request, { params }: Params) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as { channel_id?: unknown } | null
  const channelId = typeof body?.channel_id === 'string' && isUuid(body.channel_id) ? body.channel_id : null
  if (!channelId) return NextResponse.json({ error: 'channel_id is required' }, { status: 400 })

  const { ctx } = guard
  const ws = ctx.workspace.id
  const src = await source(ctx, id)
  if (!src) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  if (!src.stuck) return NextResponse.json({ error: 'not_stuck' }, { status: 409 })

  const channel = await loadChannel(ws, channelId)
  if (!channel || channel.type !== 'whatsapp' || channel.status !== 'connected' || channel.id === src.conv.channel_id) {
    return NextResponse.json({ error: 'channel_not_connected' }, { status: 400 })
  }

  const before = await existingOn(ws, src.conv.contact_id, channel.id)
  if (before && !(await ctx.db.conversations.findFirst({ where: { id: before.id }, select: { id: true } }))) {
    return NextResponse.json({ error: 'not_visible' }, { status: 403 })
  }

  const targetId = before?.id ?? (await findOrCreateConversationOnChannel(channel, src.conv.contact_id))
  if (!targetId) return NextResponse.json({ error: 'Failed to open the conversation' }, { status: 500 })

  if (!before && targetId !== src.conv.id) {
    // A new chat: same owner, team and priority as the old one, so it stays
    // in the same inboxes (and in this member's).
    const copied = await tenantDb(ws).conversations.updateMany({
      where: { id: targetId, assigned_agent_id: null },
      data: {
        assigned_agent_id: src.conv.assigned_agent_id,
        team_id: src.conv.team_id,
        priority: src.conv.priority,
      },
    })
    if (copied.count) {
      void emitConversationAssigned({ workspaceId: ws, conversationId: targetId, agentId: src.conv.assigned_agent_id, previousAgentId: null, contactId: src.conv.contact_id })
    }
  }

  const target = await tenantDb(ws).conversations.findFirst({ where: { id: targetId }, select: { last_customer_message_at: true } })
  const win = windowState('whatsapp', target?.last_customer_message_at ?? null)
  return NextResponse.json({ conversation_id: targetId, window_open: win.open })
}
