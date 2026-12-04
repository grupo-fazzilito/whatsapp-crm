import { NextResponse } from 'next/server'
import type { Prisma } from '@/generated/prisma/client'
import { requireWorkspace } from '@/lib/workspace/context'
import { cleanCloseReasons, closeReasonsOf } from '@/lib/inbox/close-reasons'

/** GET /api/inbox/close-reasons → { reasons } (the business's list, or the defaults). */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  return NextResponse.json({ reasons: closeReasonsOf(ws?.settings, workspace.locale) })
}

/** PUT /api/inbox/close-reasons { reasons: string[] } (admins, and agents with the «Grupos» setting) → { reasons } */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const body = (await request.json().catch(() => null)) as { reasons?: unknown } | null
  if (!body || !Array.isArray(body.reasons)) return NextResponse.json({ error: 'reasons must be a list' }, { status: 400 })
  const reasons = cleanCloseReasons(body.reasons)
  // Fresh read so concurrent edits of other settings keys aren't lost.
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  const settings = (ws?.settings ?? {}) as Record<string, unknown>
  const inbox = { ...((settings.inbox as Record<string, unknown>) ?? {}), close_reasons: reasons }
  try {
    await db.workspaces.updateMany({ where: { id: workspace.id }, data: { settings: { ...settings, inbox } as Prisma.InputJsonValue } })
  } catch (error) {
    console.error('[close-reasons] update failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 })
  }
  return NextResponse.json({ reasons })
}
