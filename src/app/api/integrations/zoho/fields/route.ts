import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { refreshMeta } from '@/lib/integrations/zoho/connection'

/** POST (admins) — reloads the Zoho fields (Leads, Contacts) and Deal stages for the mapping screen. */
export async function POST() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const c = await prisma.zoho_connections.findUnique({ where: { workspace_id: guard.ctx.workspace.id }, select: { id: true, status: true } })
  if (!c || c.status !== 'active') return NextResponse.json({ error: 'not_connected' }, { status: 404 })
  try {
    return NextResponse.json({ meta: await refreshMeta(c.id) })
  } catch (err) {
    console.error('[zoho] fields failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'zoho' }, { status: 502 })
  }
}
