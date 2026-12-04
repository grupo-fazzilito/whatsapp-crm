import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { MAX_CHATS, retentionCutoff } from '@/lib/assistant/history'

/**
 * GET /api/assistant/chats — my Marian chats in this business (last 30 days),
 * newest first. → { chats: [{ id, title, updated_at }] }
 */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user } = guard.ctx
  const chats = await db.assistant_chats.findMany({
    where: { user_id: user.id, updated_at: { gte: retentionCutoff() } },
    select: { id: true, title: true, updated_at: true },
    orderBy: { updated_at: 'desc' },
    take: MAX_CHATS,
  })
  return NextResponse.json({ chats }, { headers: { 'Cache-Control': 'no-store' } })
}
