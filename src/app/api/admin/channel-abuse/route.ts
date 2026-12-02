import { NextResponse } from 'next/server'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { reusedChannels } from '@/lib/billing/channel-abuse'

/** GET /api/admin/channel-abuse → every channel connected in more than one business. */
export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await reusedChannels())
}
