import 'server-only'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import type { OriginFilter } from './audience-model'

// "Origen" audience filter for broadcasts (WhatsApp and Messenger), from the
// customer-origin touches (contact_touches) and campaign links.

/**
 * Ids of the workspace's contacts that match the filter: their first touch
 * (or any touch, with touch 'any') came from the source; organic = no touch.
 */
export async function contactIdsWithOrigin(workspaceId: string, f: OriginFilter): Promise<string[]> {
  const ws = Prisma.sql`${workspaceId}::uuid`
  if (f.source === 'organic') {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT c.id FROM contacts c
      WHERE c.workspace_id = ${ws}
        AND NOT EXISTS (SELECT 1 FROM contact_touches t WHERE t.workspace_id = ${ws} AND t.contact_id = c.id)`
    return rows.map((r) => r.id)
  }
  const match =
    f.source === 'link' && f.id
      ? Prisma.sql`AND t.campaign_link_id = ${f.id}::uuid`
      : f.source === 'ad' && f.id
        ? Prisma.sql`AND (t.source_id = ${f.id} OR (t.source_id IS NULL AND t.headline = ${f.id}))`
        : Prisma.empty
  const rows =
    f.touch === 'any'
      ? await prisma.$queryRaw<{ id: string }[]>`
          SELECT DISTINCT t.contact_id AS id
          FROM contact_touches t JOIN contacts c ON c.id = t.contact_id AND c.workspace_id = ${ws}
          WHERE t.workspace_id = ${ws} AND t.source_type = ${f.source} ${match}`
      : await prisma.$queryRaw<{ id: string }[]>`
          WITH first_touch AS (
            SELECT DISTINCT ON (contact_id) contact_id, source_type, source_id, headline, campaign_link_id
            FROM contact_touches WHERE workspace_id = ${ws}
            ORDER BY contact_id, created_at
          )
          SELECT t.contact_id AS id
          FROM first_touch t JOIN contacts c ON c.id = t.contact_id AND c.workspace_id = ${ws}
          WHERE t.source_type = ${f.source} ${match}`
  return rows.map((r) => r.id)
}

export interface OriginOptions {
  /** Ads people arrived from: id = Meta's ad id (or the headline when none), most contacts first. */
  ads: { id: string; label: string; contacts: number }[]
  links: { id: string; name: string; channel_type: string }[]
}

/** Ads and campaign links to pick from in the "Origen" filter. */
export async function originOptions(workspaceId: string): Promise<OriginOptions> {
  const [ads, links] = await Promise.all([
    prisma.$queryRaw<{ id: string; label: string | null; contacts: bigint }[]>`
      SELECT COALESCE(source_id, headline) AS id, max(headline) AS label, count(DISTINCT contact_id) AS contacts
      FROM contact_touches
      WHERE workspace_id = ${workspaceId}::uuid AND source_type = 'ad' AND COALESCE(source_id, headline) IS NOT NULL
      GROUP BY 1 ORDER BY 3 DESC, 1 LIMIT 200`,
    prisma.campaign_links.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { created_at: 'desc' },
      select: { id: true, name: true, channel_type: true },
      take: 500,
    }),
  ])
  return {
    ads: ads.map((a) => ({ id: a.id, label: a.label || a.id, contacts: Number(a.contacts) })),
    links,
  }
}
