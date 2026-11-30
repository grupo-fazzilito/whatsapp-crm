import { after, NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { isBusinessProvider, PROVIDER_CAPS } from '@/lib/commerce/types'
import { integrationRow } from '@/lib/commerce/store'
import { syncOrders, syncProducts } from '@/lib/commerce/sync'

/**
 * POST /api/integrations/business/[provider]/sync { what: 'products' | 'orders' } (admins) → 202
 * Runs in the background; the card shows the result when it ends.
 */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { provider } = await params
  if (!isBusinessProvider(provider)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const body = (await request.json().catch(() => null)) as { what?: unknown } | null
  const what = body?.what === 'orders' ? 'orders' : 'products'
  if (!PROVIDER_CAPS[provider][what]) return NextResponse.json({ error: 'not_supported' }, { status: 400 })
  const row = await integrationRow(guard.ctx.workspace.id, provider)
  if (!row) return NextResponse.json({ error: 'not_connected' }, { status: 404 })
  if (row.syncing_since && Date.now() - new Date(row.syncing_since).getTime() < 30 * 60_000) return NextResponse.json({ error: 'busy' }, { status: 409 })
  after(async () => {
    try {
      if (what === 'orders') await syncOrders(row.id)
      else await syncProducts(row.id)
    } catch (err) {
      console.error(`[commerce] manual ${what} sync failed:`, err instanceof Error ? err.message : err)
    }
  })
  return NextResponse.json({ ok: true }, { status: 202 })
}
