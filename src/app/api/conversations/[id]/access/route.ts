import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'
import { decideAccess, requestAccess } from '@/lib/inbox/collisions'

const STATUS = { not_found: 404, forbidden: 403, stale: 409 } as const

/**
 * POST /api/conversations/[id]/access { action: 'request' | 'enter' }
 * Ask the assignee for write access, or (admins and the owner) enter
 * without asking. → { state, status }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace, role } = guard.ctx
  const limit = checkRateLimit(`access:${user.id}`, RATE_LIMITS.send)
  if (!limit.success) return rateLimitResponse(limit)
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 })
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null
  const action = body?.action
  if (action !== 'request' && action !== 'enter') return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  const res = await requestAccess(db, { workspaceId: workspace.id, locale: workspace.locale, userId: user.id, role }, id, action)
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: STATUS[res.error] })
  return NextResponse.json({ state: res.state, status: res.status ?? null })
}

/**
 * PATCH /api/conversations/[id]/access { request_id, allow }
 * The assignee lets the request in or turns it down. → { status }
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user } = guard.ctx
  const { id } = await params
  const body = (await request.json().catch(() => null)) as { request_id?: unknown; allow?: unknown } | null
  const requestId = body?.request_id
  if (!isUuid(id) || typeof requestId !== 'string' || !isUuid(requestId) || typeof body?.allow !== 'boolean') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const res = await decideAccess(db, user.id, id, requestId, body.allow)
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: STATUS[res.error] })
  return NextResponse.json({ status: res.status })
}
