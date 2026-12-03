import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { getZohoConfig } from '@/lib/integrations/zoho/config'
import { saveSettings } from '@/lib/integrations/zoho/connection'
import { dataCenterOf } from '@/lib/integrations/zoho/endpoints'
import { zohoStatus } from '@/lib/integrations/zoho/sync'

/** GET (admins) → { configured, connection, custom_fields, pipelines } for Settings → Integrations → Zoho CRM. */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const [cfg, status, customFields, pipelines] = await Promise.all([
    getZohoConfig(),
    zohoStatus(workspace.id),
    db.custom_fields.findMany({ select: { id: true, field_name: true }, orderBy: { created_at: 'asc' } }),
    db.pipelines.findMany({ select: { id: true, name: true, pipeline_stages: { select: { id: true, name: true }, orderBy: { position: 'asc' } } }, orderBy: { created_at: 'asc' } }),
  ])
  return NextResponse.json({
    configured: !!cfg,
    connection: status ? { ...status, data_center: dataCenterOf(status.accounts_server), accounts_server: undefined } : null,
    custom_fields: customFields,
    pipelines: pipelines.map((p) => ({ id: p.id, name: p.name, stages: p.pipeline_stages })),
  })
}

/** PUT (admins) { direction?, conversations?, field_map?, stage_map?, daily_credits? } → { settings }. */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const settings = await saveSettings(guard.ctx.workspace.id, body)
  if (!settings) return NextResponse.json({ error: 'not_connected' }, { status: 404 })
  return NextResponse.json({ settings })
}
