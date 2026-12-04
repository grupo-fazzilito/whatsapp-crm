import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { prisma } from '@/lib/db/prisma'
import { chatTitle, retentionCutoff, sanitizeLines } from '@/lib/assistant/history'

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404 })

/** GET /api/assistant/chats/[id] — one of my chats. → { chat: { id, title, lines, updated_at } } */
export async function GET(_request: Request, ctx: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await ctx.params
  if (!isUuid(id)) return notFound()
  const chat = await guard.ctx.db.assistant_chats.findFirst({
    where: { id, user_id: guard.ctx.user.id, updated_at: { gte: retentionCutoff() } },
    select: { id: true, title: true, lines: true, updated_at: true },
  })
  return chat ? NextResponse.json({ chat }, { headers: { 'Cache-Control': 'no-store' } }) : notFound()
}

/**
 * PUT /api/assistant/chats/[id] { lines } — saves my chat (the browser picks
 * the id when a new chat starts). Another person's id is refused.
 */
export async function PUT(request: Request, ctx: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, user, workspace } = guard.ctx
  const { id } = await ctx.params
  if (!isUuid(id)) return notFound()
  const body = (await request.json().catch(() => null)) as { lines?: unknown } | null
  const lines = sanitizeLines(body?.lines)
  if (!lines.length) return NextResponse.json({ error: 'empty' }, { status: 400 })

  // Platform lookup: the id must be free or already mine, in this business.
  const existing = await prisma.assistant_chats.findUnique({ where: { id }, select: { user_id: true, workspace_id: true } })
  if (existing && (existing.user_id !== user.id || existing.workspace_id !== workspace.id)) return notFound()
  const data = { title: chatTitle(lines), lines: lines as object[], updated_at: new Date() }
  if (existing) await db.assistant_chats.updateMany({ where: { id, user_id: user.id }, data })
  else await db.assistant_chats.create({ data: { id, workspace_id: workspace.id, user_id: user.id, ...data } })
  return NextResponse.json({ ok: true })
}

/** DELETE /api/assistant/chats/[id] — deletes one of my chats. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await ctx.params
  if (!isUuid(id)) return notFound()
  await guard.ctx.db.assistant_chats.deleteMany({ where: { id, user_id: guard.ctx.user.id } })
  return NextResponse.json({ ok: true })
}
