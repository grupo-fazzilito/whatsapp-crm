import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { checkAuthorizeRequest } from '@/lib/mcp/authorize'
import { GrantError, approve } from '@/lib/mcp/oauth'
import { withParams } from '@/lib/mcp/redirect'
import { mcpUrls, siteOrigin } from '@/lib/mcp/urls'
import { isUuid } from '@/lib/workspace/constants'

/**
 * POST /api/oauth/authorize — the consent form of /oauth/authorize.
 * decision=approve|deny, workspace_id, plus the original request params.
 * Same-origin only; the person must be signed in and an owner/admin of the
 * chosen business. Answers { redirect_to } (the app's redirect_uri with the
 * code or the error); the page navigates there, so a form-action CSP
 * never blocks the hop to the app.
 */
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== siteOrigin() && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'invalid_request' }, { status: 400 })
  const get = (k: string) => {
    const v = form.get(k)
    return typeof v === 'string' && v !== '' ? v : null
  }
  const check = await checkAuthorizeRequest(get)
  if (!check.ok) {
    if (check.kind === 'redirect') return NextResponse.json({ redirect_to: check.to })
    return NextResponse.json({ error: 'invalid_request', error_description: check.message }, { status: 400 })
  }
  const { req } = check
  const iss = mcpUrls().issuer

  if (get('decision') !== 'approve') {
    return NextResponse.json({ redirect_to: withParams(req.redirectUri, { error: 'access_denied', error_description: 'The user declined.', state: req.state, iss }) })
  }
  const workspaceId = get('workspace_id')
  if (!isUuid(workspaceId)) return NextResponse.json({ error: 'invalid_request', error_description: 'Choose a business.' }, { status: 400 })

  try {
    const code = await approve({ client: req.client, userId: user.id, workspaceId, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, resource: req.resource })
    return NextResponse.json({ redirect_to: withParams(req.redirectUri, { code, state: req.state, iss }) })
  } catch (err) {
    if (err instanceof GrantError) return NextResponse.json({ error: err.code, error_description: err.message }, { status: 403 })
    console.error('[oauth] authorize failed:', err)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
