import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isUuid } from '@/lib/workspace/constants'
import { contactTouches } from '@/lib/origin/server'

/** GET /api/crm/contacts/[id]/origin → { touches } oldest first (the first one is where they came from). Any member. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ touches: [] })
  try {
    return NextResponse.json({ touches: await contactTouches(guard.ctx.workspace.id, id) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[contact origin] failed:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
