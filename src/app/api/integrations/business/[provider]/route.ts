import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isBusinessProvider } from '@/lib/commerce/types'
import { connectIntegration, disconnectIntegration, setIntegrationPaused } from '@/lib/commerce/store'

type Ctx = { params: Promise<{ provider: string }> }

/**
 * PUT    /api/integrations/business/[provider] { ...fields } (admins) → { integration, name }
 *        Checks the credentials against the provider before saving; an empty secret keeps the saved one.
 * PATCH  { paused: boolean } → { ok }: pauses / resumes the automatic syncs.
 * DELETE → { ok }: disconnects (imported products and orders stay).
 */
export async function PUT(request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { provider } = await params
  if (!isBusinessProvider(provider)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const res = await connectIntegration(guard.ctx.workspace, provider, body, guard.ctx.user.id)
  if (!res.ok) return NextResponse.json({ error: res.error, field: res.field, message: res.message }, { status: res.error === 'auth' ? 422 : 400 })
  return NextResponse.json({ integration: res.integration, name: res.name })
}

export async function PATCH(request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { provider } = await params
  if (!isBusinessProvider(provider)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const body = (await request.json().catch(() => null)) as { paused?: unknown } | null
  if (typeof body?.paused !== 'boolean') return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  await setIntegrationPaused(guard.ctx.workspace.id, provider, body.paused)
  return NextResponse.json({ ok: true })
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { provider } = await params
  if (!isBusinessProvider(provider)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  await disconnectIntegration(guard.ctx.workspace.id, provider)
  return NextResponse.json({ ok: true })
}
