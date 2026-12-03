import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { removeAbuseCredits } from '@/lib/billing/channel-abuse'

const STATUS = { not_found: 404, paid_plan: 409, not_reused: 409 } as const

/** POST /api/admin/channel-abuse/remove-credits { workspace_id } → takes every credit of a free business that reuses channels. */
export async function POST(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { workspace_id?: unknown } | null
  if (typeof body?.workspace_id !== 'string') return NextResponse.json({ error: 'workspace_id is required' }, { status: 400 })
  const user = await getSessionUser()
  const result = await removeAbuseCredits(body.workspace_id, user?.id ?? null)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: STATUS[result.error] })
  return NextResponse.json(result)
}
