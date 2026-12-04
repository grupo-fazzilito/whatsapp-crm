import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { signatureFor } from '@/lib/inbox/signature-server'

/** GET /api/inbox/signature → { mode, name } (name = how my replies are signed; null = not signed). */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { user, workspace } = guard.ctx
  return NextResponse.json(await signatureFor(workspace.id, user.id))
}
