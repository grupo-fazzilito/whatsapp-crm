import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import type { InboundReferral, LoadedChannel } from '@/lib/channels'
import { extractRefCode, isLinkCode, summarizeOrigin, type OriginContactRow, type OriginEventData, type OriginReport, type TouchSource, type TouchView } from './model'

/** The same arrival reported twice (referral event, then the message) is one touch. */
const DEDUPE_MS = 24 * 60 * 60 * 1000

export interface TouchInput {
  contactId: string
  conversationId: string | null
  referral: InboundReferral | null
  /** Customer's text: a WhatsApp campaign link puts "(ref: <code>)" in it. */
  text?: string | null
  at?: Date
}

/**
 * Records where a contact came from: Meta's referral (ad, post, ig.me / m.me
 * link) and/or our campaign code in the text. Several arrivals are kept; the
 * same one within a day is recorded once.
 */
export interface Arrival {
  touchId: string
  source_type: TouchSource
  link_id: string | null
  source_id: string | null
}

/**
 * Returns the arrivals that reached a chat now: new touches with a
 * conversation, and earlier ones (an ig.me / m.me open) whose chat starts now.
 */
export async function recordTouches(channel: LoadedChannel, input: TouchInput): Promise<Arrival[]> {
  const db = tenantDb(channel.workspace_id)
  const at = input.at ?? new Date()
  const written: Arrival[] = []

  const touches: { source: TouchSource; linkId: string | null; referral: InboundReferral | null; ref: string | null }[] = []
  const r = input.referral
  // A ref that is one of our codes is a campaign link, whatever Meta calls it.
  const refCode = r?.ref && isLinkCode(r.ref.toLowerCase()) ? r.ref.toLowerCase() : null
  const textCode = extractRefCode(input.text)
  const codes = [...new Set([refCode, textCode].filter((c): c is string => !!c))]
  const links = codes.length
    ? await db.campaign_links.findMany({ where: { code: { in: codes } }, select: { id: true, code: true } })
    : []
  const linkOf = (code: string | null) => (code ? links.find((l) => l.code === code)?.id ?? null : null)

  if (r) {
    const linkId = linkOf(refCode)
    touches.push({ source: linkId ? 'link' : r.sourceType, linkId, referral: r, ref: r.ref ?? null })
  }
  const textLink = linkOf(textCode)
  if (textLink && !touches.some((t) => t.linkId === textLink)) {
    touches.push({ source: 'link', linkId: textLink, referral: null, ref: textCode })
  }

  for (const t of touches) {
    const sourceId = t.referral?.sourceId ?? null
    const recent = await db.contact_touches.findFirst({
      where: {
        contact_id: input.contactId,
        source_type: t.source,
        created_at: { gte: new Date(at.getTime() - DEDUPE_MS) },
        ...(t.linkId ? { campaign_link_id: t.linkId } : sourceId ? { source_id: sourceId } : { ref: t.ref }),
      },
      select: { id: true, conversation_id: true },
    })
    if (recent) {
      // Opened from an ad / link before writing: the chat now exists, so it gets the line.
      if (!recent.conversation_id && input.conversationId) {
        await db.contact_touches.updateMany({ where: { id: recent.id }, data: { conversation_id: input.conversationId } })
        await originEvent(channel, input.conversationId, recent.id, at).catch(() => {})
        written.push({ touchId: recent.id, source_type: t.source, link_id: t.linkId, source_id: sourceId })
      }
      continue
    }
    const row = await db.contact_touches.create({
      select: { id: true },
      data: {
        workspace_id: channel.workspace_id,
        contact_id: input.contactId,
        conversation_id: input.conversationId,
        channel_id: channel.id,
        channel_type: channel.type,
        source_type: t.source,
        source_id: sourceId,
        ref: t.ref,
        campaign_link_id: t.linkId,
        headline: t.referral?.headline ?? null,
        body: t.referral?.body ?? null,
        source_url: t.referral?.sourceUrl ?? null,
        media_url: t.referral?.mediaUrl ?? null,
        ctwa_clid: t.referral?.ctwaClid ?? null,
        raw: (t.referral?.raw ?? undefined) as Prisma.InputJsonValue | undefined,
        created_at: at,
      },
    })
    if (input.conversationId) {
      await originEvent(channel, input.conversationId, row.id, at).catch(() => {})
      written.push({ touchId: row.id, source_type: t.source, link_id: t.linkId, source_id: sourceId })
    }
  }
  return written
}

/**
 * "Llegó desde el anuncio «…»" line in the chat, at the moment of the arrival
 * (1 ms before the message it came with, so it shows above it).
 */
async function originEvent(channel: LoadedChannel, conversationId: string, touchId: string, at: Date) {
  const db = tenantDb(channel.workspace_id)
  const t = await db.contact_touches.findFirst({ where: { id: touchId } })
  if (!t) return
  const link = t.campaign_link_id ? await db.campaign_links.findFirst({ where: { id: t.campaign_link_id }, select: { name: true } }) : null
  const data: OriginEventData = {
    touch_id: t.id,
    source_type: t.source_type as TouchSource,
    channel_type: t.channel_type,
    source_id: t.source_id,
    ref: t.ref,
    headline: t.headline,
    body: t.body,
    source_url: t.source_url,
    media_url: t.media_url,
    link_id: t.campaign_link_id,
    link_name: link?.name ?? null,
  }
  await db.conversation_events.create({
    data: {
      workspace_id: channel.workspace_id,
      conversation_id: conversationId,
      type: 'origin',
      data: data as unknown as Prisma.InputJsonObject,
      created_at: new Date(at.getTime() - 1),
    },
  })
}

/** A contact's touches, oldest (first touch) first. */
export async function contactTouches(workspaceId: string, contactId: string): Promise<TouchView[]> {
  const db = tenantDb(workspaceId)
  const rows = await db.contact_touches.findMany({
    where: { contact_id: contactId },
    orderBy: { created_at: 'asc' },
    take: 100,
    select: {
      id: true,
      created_at: true,
      channel_type: true,
      source_type: true,
      source_id: true,
      ref: true,
      headline: true,
      body: true,
      source_url: true,
      media_url: true,
      campaign_link_id: true,
    },
  })
  const linkIds = [...new Set(rows.map((r) => r.campaign_link_id).filter((x): x is string => !!x))]
  const links = linkIds.length ? await db.campaign_links.findMany({ where: { id: { in: linkIds } }, select: { id: true, name: true } }) : []
  const nameOf = new Map(links.map((l) => [l.id, l.name]))
  return rows.map((r) => ({
    ...r,
    created_at: r.created_at as unknown as string,
    source_type: r.source_type as TouchSource,
    link_name: r.campaign_link_id ? nameOf.get(r.campaign_link_id) ?? null : null,
  }))
}

// ------------------------------------------------------------
// Click counting (public /l/<code>)
// ------------------------------------------------------------
/** The link behind a public code, with its channel; null when unknown. */
export async function linkForRedirect(code: string) {
  if (!isLinkCode(code)) return null
  const link = await prisma.campaign_links.findUnique({
    where: { code },
    select: { id: true, workspace_id: true, channel_id: true, channel_type: true, code: true, message: true },
  })
  if (!link) return null
  const db = tenantDb(link.workspace_id)
  const channel = link.channel_id
    ? await db.channels.findFirst({ where: { id: link.channel_id }, select: { type: true, external_id: true, display_handle: true, settings: true } })
    : await db.channels.findFirst({
        where: { type: link.channel_type },
        orderBy: { created_at: 'asc' },
        select: { type: true, external_id: true, display_handle: true, settings: true },
      })
  return { link, channel }
}

export async function countClick(linkId: string) {
  await prisma.campaign_links.update({ where: { id: linkId }, data: { clicks: { increment: 1 }, last_click_at: new Date() } }).catch(() => {})
}

// ------------------------------------------------------------
// Link stats (all time) and the origin report (a period)
// ------------------------------------------------------------
export interface LinkStats {
  chats: number
  contacts: number
  orders: number
  revenue: number
  dealsWon: number
  dealsValue: number
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0) || 0)

/**
 * Per campaign link: chats it started (touches), contacts it brought first
 * (first touch), and those contacts' orders (not cancelled), revenue and
 * won deals.
 */
export async function campaignLinkStats(workspaceId: string): Promise<Map<string, LinkStats>> {
  const rows = await prisma.$queryRaw<
    { id: string; chats: bigint; contacts: bigint; orders: bigint; revenue: unknown; deals_won: bigint; deals_value: unknown }[]
  >`
    WITH first_touch AS (
      SELECT DISTINCT ON (contact_id) contact_id, campaign_link_id
      FROM contact_touches WHERE workspace_id = ${workspaceId}::uuid
      ORDER BY contact_id, created_at
    ), brought AS (
      SELECT contact_id, campaign_link_id FROM first_touch WHERE campaign_link_id IS NOT NULL
    ), ord AS (
      SELECT b.campaign_link_id, count(*) AS n, sum(o.total) AS total
      FROM orders o JOIN brought b ON b.contact_id = o.contact_id
      WHERE o.workspace_id = ${workspaceId}::uuid AND o.status <> 'cancelled'
      GROUP BY b.campaign_link_id
    ), won AS (
      SELECT b.campaign_link_id, count(*) AS n, sum(d.value) AS v
      FROM deals d JOIN brought b ON b.contact_id = d.contact_id
      WHERE d.workspace_id = ${workspaceId}::uuid AND d.status = 'won'
      GROUP BY b.campaign_link_id
    )
    SELECT l.id,
      (SELECT count(*) FROM contact_touches t WHERE t.workspace_id = ${workspaceId}::uuid AND t.campaign_link_id = l.id) AS chats,
      (SELECT count(*) FROM brought b WHERE b.campaign_link_id = l.id) AS contacts,
      COALESCE(ord.n, 0) AS orders, COALESCE(ord.total, 0) AS revenue,
      COALESCE(won.n, 0) AS deals_won, COALESCE(won.v, 0) AS deals_value
    FROM campaign_links l
    LEFT JOIN ord ON ord.campaign_link_id = l.id
    LEFT JOIN won ON won.campaign_link_id = l.id
    WHERE l.workspace_id = ${workspaceId}::uuid`
  return new Map(
    rows.map((r) => [
      r.id,
      {
        chats: num(r.chats),
        contacts: num(r.contacts),
        orders: num(r.orders),
        revenue: Math.round(num(r.revenue) * 100) / 100,
        dealsWon: num(r.deals_won),
        dealsValue: Math.round(num(r.deals_value) * 100) / 100,
      },
    ]),
  )
}

export const ORIGIN_ROW_CAP = 50_000

/**
 * Contacts created in [from, to) grouped by their first touch (organic when
 * none). `channelId` keeps the ones whose first touch / first chat was on it.
 */
export async function originReport(workspaceId: string, f: { from: Date; to: Date; channelId?: string | null }): Promise<OriginReport> {
  const channelId = f.channelId ?? null
  const rows = await prisma.$queryRaw<
    {
      contact_id: string
      channel_type: string | null
      source_type: string | null
      source_id: string | null
      headline: string | null
      link_id: string | null
      link_name: string | null
      orders: bigint | null
      revenue: unknown
      deals_won: bigint | null
      deals_value: unknown
    }[]
  >`
    WITH fresh AS (
      SELECT id FROM contacts
      WHERE workspace_id = ${workspaceId}::uuid AND created_at >= ${f.from} AND created_at < ${f.to}
    ), first_touch AS (
      SELECT DISTINCT ON (t.contact_id) t.contact_id, t.channel_id, t.channel_type, t.source_type, t.source_id, t.headline, t.campaign_link_id
      FROM contact_touches t JOIN fresh ON fresh.id = t.contact_id
      WHERE t.workspace_id = ${workspaceId}::uuid
      ORDER BY t.contact_id, t.created_at
    ), first_chat AS (
      SELECT DISTINCT ON (cv.contact_id) cv.contact_id, cv.channel_id, COALESCE(ch.type, cv.channel_type) AS channel_type
      FROM conversations cv JOIN fresh ON fresh.id = cv.contact_id
      LEFT JOIN channels ch ON ch.id = cv.channel_id
      WHERE cv.workspace_id = ${workspaceId}::uuid
      ORDER BY cv.contact_id, cv.created_at
    ), ord AS (
      SELECT o.contact_id, count(*) AS n, sum(o.total) AS total
      FROM orders o JOIN fresh ON fresh.id = o.contact_id
      WHERE o.workspace_id = ${workspaceId}::uuid AND o.status <> 'cancelled'
      GROUP BY o.contact_id
    ), won AS (
      SELECT d.contact_id, count(*) AS n, sum(d.value) AS v
      FROM deals d JOIN fresh ON fresh.id = d.contact_id
      WHERE d.workspace_id = ${workspaceId}::uuid AND d.status = 'won'
      GROUP BY d.contact_id
    )
    SELECT fresh.id AS contact_id,
      COALESCE(ft.channel_type, fc.channel_type) AS channel_type,
      ft.source_type, ft.source_id, ft.headline,
      ft.campaign_link_id AS link_id, l.name AS link_name,
      ord.n AS orders, ord.total AS revenue, won.n AS deals_won, won.v AS deals_value
    FROM fresh
    LEFT JOIN first_touch ft ON ft.contact_id = fresh.id
    LEFT JOIN first_chat fc ON fc.contact_id = fresh.id
    LEFT JOIN campaign_links l ON l.id = ft.campaign_link_id
    LEFT JOIN ord ON ord.contact_id = fresh.id
    LEFT JOIN won ON won.contact_id = fresh.id
    WHERE ${channelId}::uuid IS NULL OR COALESCE(ft.channel_id, fc.channel_id) = ${channelId}::uuid
    LIMIT ${ORIGIN_ROW_CAP + 1}`
  const truncated = rows.length > ORIGIN_ROW_CAP
  const contacts: OriginContactRow[] = rows.slice(0, ORIGIN_ROW_CAP).map((r) => ({
    contactId: r.contact_id,
    channelType: r.channel_type,
    sourceType: (r.source_type as TouchSource | null) ?? null,
    sourceId: r.source_id,
    headline: r.headline,
    linkId: r.link_id,
    linkName: r.link_name,
    orders: num(r.orders),
    revenue: num(r.revenue),
    dealsWon: num(r.deals_won),
    dealsValue: num(r.deals_value),
  }))
  return summarizeOrigin(contacts, truncated)
}
