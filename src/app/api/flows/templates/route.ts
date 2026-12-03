import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { listFlowTemplates } from '@/lib/flows/templates'
import { getLocale } from '@/i18n/server'

/**
 * GET /api/flows/templates
 *
 * Returns the static template gallery (slug + name + description +
 * icon hint + node_count) so the New-flow dialog can render cards
 * without bundling the full template payloads client-side. Bodies
 * are fetched only on actual clone via POST /api/flows.
 *
 * Available to any workspace member. Flows is in soft-GA.
 */
export async function GET() {
  const guard = await requireWorkspace()
  if (!guard.ok) return guard.response
  // Shallow shape so the client gallery doesn't have to know about
  // the full node tree.
  const templates = listFlowTemplates(await getLocale()).map((t) => ({
    slug: t.slug,
    name: t.name,
    description: t.description,
    icon: t.icon,
    trigger_type: t.trigger_type,
    node_count: t.nodes.length,
  }))
  return NextResponse.json({ templates })
}
