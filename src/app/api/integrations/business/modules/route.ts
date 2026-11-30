import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { isIntegrationModule } from '@/lib/commerce/modules'

/** PUT /api/integrations/business/modules { module, enabled } (admins) → { ok }: shows or hides an integration in Settings. */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { module?: unknown; enabled?: unknown } | null
  if (!body || !isIntegrationModule(body.module) || typeof body.enabled !== 'boolean') return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const patch = JSON.stringify({ [body.module]: body.enabled })
  await prisma.$executeRaw`UPDATE public.workspaces
    SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), '{integration_modules}', COALESCE(settings->'integration_modules', '{}'::jsonb) || ${patch}::jsonb)
    WHERE id = ${guard.ctx.workspace.id}::uuid`
  return NextResponse.json({ ok: true })
}
