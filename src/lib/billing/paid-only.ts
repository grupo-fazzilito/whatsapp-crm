import 'server-only'
import { NextResponse } from 'next/server'
import { hasActiveSubscription } from './subscriptions'

/**
 * Exports (backups, report PDFs) are for the paid plan: on the free plan a
 * business could copy its flows and data into a fresh account. Null when
 * allowed; otherwise the 402 to return.
 */
export async function paidOnly(workspaceId: string): Promise<NextResponse | null> {
  if (await hasActiveSubscription(workspaceId)) return null
  return NextResponse.json({ error: 'paid_plan_required', code: 'paid_plan_required' }, { status: 402 })
}
