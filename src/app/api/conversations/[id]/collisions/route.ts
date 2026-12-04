import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { collisionSnapshot, setPresence } from '@/lib/inbox/collisions'

/**
 * GET /api/conversations/[id]/collisions
 * → { state, canEnter, assignee, presence, mine, requests } (see collisionSnapshot)
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, role } = guard.ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const snap = await collisionSnapshot(db, id, user.id, role)
  if (!snap) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  return NextResponse.json(snap)
}

/**
 * POST /api/conversations/[id]/collisions { state: 'viewing' | 'typing' | 'left' }
 * Presence heartbeat of the open thread. → { ok }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as { state?: unknown } | null
  const state = body?.state
  if (state !== 'viewing' && state !== 'typing' && state !== 'left') return NextResponse.json({ error: 'Invalid state' }, { status: 400 })
  const ok = await setPresence(db, workspace.id, id, user.id, state)
  if (!ok) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
