import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { disconnectZoho } from '@/lib/integrations/zoho/connection'

/** POST (admins) — stops the sync and revokes Zoho's token. Contacts and deals stay in Whasalia and in Zoho. */
export async function POST() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  await disconnectZoho(guard.ctx.workspace.id)
  return NextResponse.json({ ok: true })
}
