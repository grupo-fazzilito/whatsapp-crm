import { NextResponse } from 'next/server'
import type { Prisma } from '@/generated/prisma/client'
import { requireWorkspace } from '@/lib/workspace/context'
import { autoCloseHoursOf, cleanAutoCloseHours } from '@/lib/inbox/auto-close-rules'

/** GET /api/inbox/auto-close → { hours } (null = off) */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  return NextResponse.json({ hours: autoCloseHoursOf(ws?.settings) })
}

/** PUT /api/inbox/auto-close { hours: number | null } (admins, and agents with the «Grupos» setting) → { hours } */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const body = (await request.json().catch(() => null)) as { hours?: unknown } | null
  if (!body || !('hours' in body)) return NextResponse.json({ error: 'hours is required' }, { status: 400 })
  const hours = body.hours === null ? null : cleanAutoCloseHours(body.hours)
  if (body.hours !== null && hours === null) return NextResponse.json({ error: 'Las horas no son válidas.' }, { status: 400 })
  // Fresh read so concurrent edits of other settings keys aren't lost.
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  const settings = (ws?.settings ?? {}) as Record<string, unknown>
  const inbox = { ...((settings.inbox as Record<string, unknown>) ?? {}), auto_close: { hours } }
  try {
    await db.workspaces.updateMany({ where: { id: workspace.id }, data: { settings: { ...settings, inbox } as Prisma.InputJsonValue } })
  } catch (error) {
    console.error('[auto-close] update failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 })
  }
  return NextResponse.json({ hours })
}
