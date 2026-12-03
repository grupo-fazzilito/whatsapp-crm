import 'server-only'
import type { TenantDb } from '@/lib/db/tenant'
import { isPrismaError } from '@/lib/db/errors'
import { campaignLinkStats, type LinkStats } from './server'
import { channelAddress, isCampaignChannel, linkTarget, newLinkCode, shortLinkUrl, type CampaignChannel } from './model'

export interface CampaignLinkView {
  id: string
  name: string
  channel_type: CampaignChannel
  channel_id: string | null
  channel_name: string | null
  code: string
  message: string | null
  clicks: number
  last_click_at: string | null
  created_at: string
  short_url: string
  /** Where the link opens; null when its channel is gone or has no public address. */
  target: string | null
  stats: LinkStats
}

const EMPTY_STATS: LinkStats = { chats: 0, contacts: 0, orders: 0, revenue: 0, dealsWon: 0, dealsValue: 0 }
const CHANNEL_SELECT = { id: true, name: true, type: true, external_id: true, display_handle: true, settings: true } as const

/** A channel a link can open, and whether it has the public number / username it needs. */
export interface LinkChannelOption {
  id: string
  name: string
  type: CampaignChannel
  ready: boolean
}

export async function listCampaignLinks(db: TenantDb, workspaceId: string, origin: string): Promise<{ links: CampaignLinkView[]; channels: LinkChannelOption[] }> {
  const [links, channels, stats] = await Promise.all([
    db.campaign_links.findMany({ orderBy: { created_at: 'desc' }, take: 500 }),
    db.channels.findMany({ where: { type: { in: ['whatsapp', 'instagram', 'messenger'] } }, select: CHANNEL_SELECT, orderBy: { created_at: 'asc' } }),
    campaignLinkStats(workspaceId),
  ])
  const views = links.map((l) => {
    const channel = l.channel_id ? channels.find((c) => c.id === l.channel_id) ?? null : channels.find((c) => c.type === l.channel_type) ?? null
    return {
      id: l.id,
      name: l.name,
      channel_type: l.channel_type as CampaignChannel,
      channel_id: l.channel_id,
      channel_name: channel?.name ?? null,
      code: l.code,
      message: l.message,
      clicks: l.clicks,
      last_click_at: l.last_click_at as unknown as string | null,
      created_at: l.created_at as unknown as string,
      short_url: shortLinkUrl(origin, l.code),
      target: linkTarget(l, channel),
      stats: stats.get(l.id) ?? EMPTY_STATS,
    }
  })
  const options = channels
    .filter((c) => isCampaignChannel(c.type))
    .map((c) => ({ id: c.id, name: c.name, type: c.type as CampaignChannel, ready: channelAddress(c) !== null }))
  return { links: views, channels: options }
}

export type LinkInput = { name: string; channel_id: string; message: string | null }

/** Body → clean input, or an error code for the UI. */
export function parseLinkInput(body: Record<string, unknown> | null, partial = false): { ok: true; value: Partial<LinkInput> } | { ok: false; error: string } {
  const value: Partial<LinkInput> = {}
  if (!partial || body?.name !== undefined) {
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : ''
    if (!name) return { ok: false, error: 'name_required' }
    value.name = name
  }
  if (!partial || body?.channel_id !== undefined) {
    if (typeof body?.channel_id !== 'string' || !body.channel_id) return { ok: false, error: 'channel_required' }
    value.channel_id = body.channel_id
  }
  if (body?.message !== undefined) {
    value.message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) || null : null
  }
  return { ok: true, value }
}

/** The workspace's channel a link may use (WhatsApp, Instagram or Messenger). */
export async function linkChannel(db: TenantDb, channelId: string) {
  const ch = await db.channels.findFirst({ where: { id: channelId }, select: CHANNEL_SELECT }).catch(() => null)
  return ch && isCampaignChannel(ch.type) ? ch : null
}

/** Creates a link with a fresh unique code (retries on the rare collision). */
export async function createCampaignLink(db: TenantDb, workspaceId: string, userId: string, input: LinkInput & { channel_type: CampaignChannel }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.campaign_links.create({
        data: {
          workspace_id: workspaceId,
          name: input.name,
          channel_id: input.channel_id,
          channel_type: input.channel_type,
          message: input.message ?? null,
          code: newLinkCode(),
          created_by: userId,
        },
        select: { id: true },
      })
    } catch (err) {
      if (!isPrismaError(err, 'P2002')) throw err
    }
  }
  throw new Error('could not allocate a link code')
}
