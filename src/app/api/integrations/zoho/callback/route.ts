import { after, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { siteUrl } from '@/lib/integrations/google/endpoints'
import { verifyState } from '@/lib/integrations/google/state'
import { zohoStateSecret } from '@/lib/integrations/zoho/model'
import { completeZohoConnect } from '@/lib/integrations/zoho/connection'
import { DEFAULT_ACCOUNTS_SERVER } from '@/lib/integrations/zoho/endpoints'
import { processWorkspace } from '@/lib/integrations/zoho/sync'

/**
 * Zoho redirects here after consent with `code`, `location` and
 * `accounts-server` (the user's data center):
 * https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const back = new URL('/settings', siteUrl())
  back.searchParams.set('tab', 'integrations')
  const fail = (reason: string) => {
    back.searchParams.set('zoho', 'error')
    back.searchParams.set('reason', reason)
    return NextResponse.redirect(back, { status: 303 })
  }
  if (url.searchParams.get('error')) return fail(url.searchParams.get('error') === 'access_denied' ? 'denied' : 'zoho')
  const check = verifyState(url.searchParams.get('state'), zohoStateSecret())
  if (!check.ok) return fail(`state_${check.reason}`)
  const user = await getSessionUser()
  if (!user || user.id !== check.state.u) return fail('session')
  const code = url.searchParams.get('code')
  if (!code) return fail('code')
  // The workspace comes from the signed state: check the role again now.
  const member = await prisma.workspace_members.findFirst({ where: { workspace_id: check.state.w, user_id: user.id, status: 'active' }, select: { role: true } })
  if (!member || !['owner', 'admin'].includes(member.role)) return fail('forbidden')
  try {
    await completeZohoConnect({
      workspaceId: check.state.w,
      userId: user.id,
      code,
      accountsServer: url.searchParams.get('accounts-server') || DEFAULT_ACCOUNTS_SERVER,
      location: url.searchParams.get('location'),
    })
  } catch (err) {
    console.error('[zoho] connect failed:', err instanceof Error ? err.message : err)
    return fail('zoho')
  }
  after(() => processWorkspace(check.state.w).catch(() => {}))
  back.searchParams.set('zoho', 'connected')
  return NextResponse.redirect(back, { status: 303 })
}
