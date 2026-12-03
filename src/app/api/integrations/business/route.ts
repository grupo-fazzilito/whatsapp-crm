import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { listIntegrations } from '@/lib/commerce/store'
import { INTEGRATION_MODULES } from '@/lib/commerce/modules'

/**
 * GET /api/integrations/business → { integrations, modules, in_use } (admins)
 * Connected stores / Odoo (no secrets), the switched-on modules
 * and which modules are already in use.
 */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const [integrations, calendars, calendly, keys, hooks, zoho] = await Promise.all([
    listIntegrations(workspace.id),
    db.calendar_connections.count().catch(() => 0),
    db.calendly_connections.count().catch(() => 0),
    db.api_keys.count({ where: { revoked_at: null } }).catch(() => 0),
    db.webhook_endpoints.count().catch(() => 0),
    db.zoho_connections.count().catch(() => 0),
  ])
  const in_use: Record<string, boolean> = { google_calendar: calendars > 0, calendly: calendly > 0, api_keys: keys > 0, webhooks: hooks > 0, zoho_crm: zoho > 0 }
  for (const i of integrations) in_use[i.provider] = true
  const saved = ((workspace.settings as Record<string, unknown> | null)?.integration_modules ?? {}) as Record<string, unknown>
  const modules: Record<string, boolean> = {}
  for (const m of INTEGRATION_MODULES) if (typeof saved[m] === 'boolean') modules[m] = saved[m] as boolean
  return NextResponse.json({ integrations, modules, in_use })
}
