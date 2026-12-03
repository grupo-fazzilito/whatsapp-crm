import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { liveCalls } from '@/lib/calls/server'
import { conversationVisible } from '@/lib/inbox/access'

/** GET /api/calls — WhatsApp calls ringing or in progress (an inbox opened mid-ring picks them up). */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const calls = await liveCalls(guard.ctx.workspace.id)
  const { inbox } = guard.ctx
  if (inbox.kind === 'all') return NextResponse.json({ calls })
  // Only calls of conversations this member's inbox shows.
  const seen = await Promise.all(calls.map((c) => (c.conversation_id ? conversationVisible(inbox, c.conversation_id) : false)))
  return NextResponse.json({ calls: calls.filter((_, i) => seen[i]) })
}
