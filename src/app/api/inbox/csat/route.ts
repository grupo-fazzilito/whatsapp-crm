import { NextResponse } from 'next/server'
import type { Prisma } from '@/generated/prisma/client'
import { requireWorkspace } from '@/lib/workspace/context'
import { cleanCsatSettings, csatSettingsOf, defaultCsatQuestion } from '@/lib/inbox/csat-rules'

/** GET /api/inbox/csat → { csat: { enabled, question }, defaultQuestion } */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  return NextResponse.json({ csat: csatSettingsOf(ws?.settings), defaultQuestion: defaultCsatQuestion(workspace.locale) })
}

/** PUT /api/inbox/csat { enabled, question } (admins, and agents with the «Grupos» setting) → { csat } */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'La solicitud no es válida.' }, { status: 400 })
  // Fresh read so concurrent edits of other settings keys aren't lost.
  const ws = await db.workspaces.findFirst({ select: { settings: true }, where: { id: workspace.id } }).catch(() => null)
  const settings = (ws?.settings ?? {}) as Record<string, unknown>
  const csat = cleanCsatSettings({ ...csatSettingsOf(settings), ...body }) as unknown as Record<string, unknown>
  const inbox = { ...((settings.inbox as Record<string, unknown>) ?? {}), csat }
  try {
    await db.workspaces.updateMany({ where: { id: workspace.id }, data: { settings: { ...settings, inbox } as Prisma.InputJsonValue } })
  } catch (error) {
    console.error('[csat] update failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 })
  }
  return NextResponse.json({ csat })
}
