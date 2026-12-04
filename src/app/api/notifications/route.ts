import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'

/**
 * GET   /api/notifications?limit=30&from=&to=&type=&unread=1&before= → { notifications, unread, next_before }
 *   The caller's notifications in the active workspace, newest first.
 *   from / to: ISO instants (the page sends the local day's bounds);
 *   type: one notification type; unread=1: only unread; before: the
 *   created_at of the last one shown, for the next page.
 * PATCH /api/notifications { ids: string[] } | { all: true } → { ok, unread }
 *   Marks notifications as read.
 */
export async function GET(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx
  const sp = new URL(request.url).searchParams
  const raw = Number(sp.get('limit') ?? 30)
  const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 100) : 30
  const instant = (v: string | null) => {
    if (!v) return null
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const from = instant(sp.get('from'))
  const to = instant(sp.get('to'))
  const before = instant(sp.get('before'))
  const type = sp.get('type')
  const createdAt = {
    ...(from ? { gte: from } : {}),
    ...(to || before ? { lt: to && before ? (to < before ? to : before) : (to ?? before)! } : {}),
  }

  const mine = { workspace_id: workspace.id, user_id: user.id }
  const where = {
    ...mine,
    ...(Object.keys(createdAt).length ? { created_at: createdAt } : {}),
    ...(type && /^[a-z_]{1,30}$/.test(type) ? { type } : {}),
    ...(sp.get('unread') === '1' ? { read_at: null } : {}),
  }
  const [list, unread] = await Promise.allSettled([
    db.notifications.findMany({ where, orderBy: { created_at: 'desc' }, take: limit + 1 }),
    db.notifications.count({ where: { ...mine, read_at: null } }),
  ])
  if (list.status === 'rejected') {
    console.error('[notifications] list failed:', list.reason instanceof Error ? list.reason.message : list.reason)
    return NextResponse.json({ error: 'Failed to load notifications' }, { status: 500 })
  }
  const rows = list.value.slice(0, limit)
  const last = rows[rows.length - 1]
  const nextBefore = list.value.length > limit && last ? new Date(last.created_at as unknown as string).toISOString() : null
  return NextResponse.json({ notifications: rows, unread: unread.status === 'fulfilled' ? unread.value : 0, next_before: nextBefore })
}

export async function PATCH(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })

  const unreadMine = { workspace_id: workspace.id, user_id: user.id, read_at: null }
  let ids: string[] | null = null
  if (body.all !== true) {
    ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === 'string' && isUuid(x)).slice(0, 200) : []
    if (!ids.length) return NextResponse.json({ error: 'ids or all is required' }, { status: 400 })
  }
  try {
    await db.notifications.updateMany({
      where: { ...unreadMine, ...(ids ? { id: { in: ids } } : {}) },
      data: { read_at: new Date().toISOString() },
    })
  } catch (err) {
    console.error('[notifications] mark read failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 })
  }
  const count = await db.notifications.count({ where: unreadMine }).catch(() => 0)
  return NextResponse.json({ ok: true, unread: count })
}
