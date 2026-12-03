import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { buildAuthUrl } from '@/lib/integrations/zoho/api'
import { zohoStateSecret } from '@/lib/integrations/zoho/model'
import { signState } from '@/lib/integrations/google/state'

/** GET (admins) — starts the Zoho consent; the signed state binds it to this workspace and user. */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { user, workspace } = guard.ctx
  const url = await buildAuthUrl(signState({ w: workspace.id, s: '', u: user.id }, zohoStateSecret()))
  if (!url) return NextResponse.json({ error: 'Zoho CRM is not configured on this platform' }, { status: 503 })
  return NextResponse.redirect(url, { status: 302 })
}
