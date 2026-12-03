import type { InboundEvent, InboundReferral } from '../types'

/**
 * Meta's `referral` object (Messenger / Instagram): an ad (source ADS), an
 * m.me / ig.me link with `ref` (SHORTLINK / IGME...), a chat plugin...
 */
export interface MetaReferral {
  ref?: string
  source?: string
  type?: string
  ad_id?: string
  referer_uri?: string
  is_guest_user?: boolean
  ads_context_data?: { ad_title?: string; photo_url?: string; video_url?: string; post_id?: string; product_id?: string }
  product?: { id?: string }
}

interface MessagingEvent {
  sender: { id: string }
  recipient: { id: string }
  timestamp: number
  message?: {
    mid: string
    text?: string
    is_echo?: boolean
    is_deleted?: boolean
    quick_reply?: { payload: string }
    reply_to?: { mid?: string }
    attachments?: { type: string; payload?: { url?: string; title?: string; coordinates?: { lat: number; long: number } } }[]
    referral?: MetaReferral
  }
  postback?: { mid?: string; title?: string; payload: string; referral?: MetaReferral }
  /** messaging_referrals: the person opened the chat from an ad or a link (no message yet). */
  referral?: MetaReferral
  delivery?: { mids?: string[]; watermark: number }
  read?: { watermark: number; mid?: string }
  reaction?: { mid: string; action: 'react' | 'unreact'; emoji?: string; reaction?: string }
}

export interface MetaMessagingBody {
  object?: 'page' | 'instagram' | string
  entry?: { id: string; time: number; messaging?: MessagingEvent[] }[]
}

const ATTACHMENT_TYPE: Record<string, 'image' | 'video' | 'audio' | 'document' | 'location'> = {
  image: 'image',
  video: 'video',
  audio: 'audio',
  file: 'document',
  location: 'location',
}

const clean = (v: unknown, max = 500): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

/**
 * Meta `referral` → normalized origin. An ad (source ADS or an ad id) is an
 * 'ad'; a link with `ref` is 'other' (ingest matches it to a campaign link).
 * Null when there's nothing to tell where the person came from.
 */
export function metaReferral(r: MetaReferral | undefined | null): InboundReferral | null {
  if (!r || typeof r !== 'object') return null
  const ctx = r.ads_context_data ?? {}
  const ref = clean(r.ref, 200)
  const adId = clean(r.ad_id, 100)
  const isAd = !!adId || r.source === 'ADS'
  if (!isAd && !ref) return null
  return {
    sourceType: isAd ? 'ad' : 'other',
    sourceId: isAd ? adId ?? clean(ctx.post_id, 100) : null,
    ref,
    headline: clean(ctx.ad_title),
    body: null,
    sourceUrl: clean(r.referer_uri, 1000),
    mediaUrl: clean(ctx.photo_url, 2000) ?? clean(ctx.video_url, 2000),
    ctwaClid: null,
    raw: r as Record<string, unknown>,
  }
}

/** `{ referral }` only when there is one (events stay as before otherwise). */
export function withReferral(r: InboundReferral | null): { referral?: InboundReferral } {
  return r ? { referral: r } : {}
}

/**
 * Messenger (object=page) and Instagram (object=instagram) webhooks →
 * normalized events. `entry.id` is the page id / Instagram account id,
 * which is the channel's external_id. Echoes of our own sends are skipped.
 */
export function parseMetaMessagingWebhook(body: MetaMessagingBody): InboundEvent[] {
  const events: InboundEvent[] = []
  for (const entry of body.entry ?? []) {
    const channelExternalId = entry.id
    for (const ev of entry.messaging ?? []) {
      const from = { externalId: ev.sender.id }
      const timestamp = ev.timestamp

      if (ev.reaction) {
        events.push({
          kind: 'reaction',
          channelExternalId,
          from,
          targetExternalId: ev.reaction.mid,
          emoji: ev.reaction.action === 'unreact' ? null : ev.reaction.emoji ?? ev.reaction.reaction ?? null,
          timestamp,
        })
        continue
      }

      // messaging_referrals: opened from an ad / link, nothing written yet.
      if (ev.referral && !ev.message && !ev.postback) {
        const referral = metaReferral(ev.referral)
        if (referral) events.push({ kind: 'referral', channelExternalId, from, referral, timestamp })
        continue
      }

      if (ev.postback) {
        events.push({
          kind: 'message',
          channelExternalId,
          from,
          externalMessageId: ev.postback.mid ?? `postback-${ev.sender.id}-${timestamp}`,
          timestamp,
          contentType: 'interactive',
          text: ev.postback.title ?? ev.postback.payload,
          interactiveReplyId: ev.postback.payload,
          ...withReferral(metaReferral(ev.postback.referral)),
        })
        continue
      }

      if (ev.delivery?.mids) {
        for (const mid of ev.delivery.mids) {
          events.push({ kind: 'status', channelExternalId, externalMessageId: mid, status: 'delivered', timestamp })
        }
        continue
      }

      const msg = ev.message
      if (!msg || msg.is_echo || msg.is_deleted) continue

      const base = {
        kind: 'message' as const,
        channelExternalId,
        from,
        externalMessageId: msg.mid,
        timestamp,
        replyToExternalId: msg.reply_to?.mid ?? null,
        ...withReferral(metaReferral(msg.referral)),
      }

      if (msg.quick_reply) {
        events.push({
          ...base,
          contentType: 'interactive',
          text: msg.text ?? msg.quick_reply.payload,
          interactiveReplyId: msg.quick_reply.payload,
        })
        continue
      }

      const att = msg.attachments?.[0]
      if (att) {
        const type = ATTACHMENT_TYPE[att.type]
        if (type === 'location' && att.payload?.coordinates) {
          const c = att.payload.coordinates
          events.push({ ...base, contentType: 'location', text: [att.payload.title, `${c.lat},${c.long}`].filter(Boolean).join(' - ') })
        } else if (type) {
          events.push({ ...base, contentType: type, text: msg.text ?? null, mediaUrl: att.payload?.url ?? null })
        } else {
          events.push({ ...base, contentType: 'text', text: msg.text ?? att.payload?.url ?? `[${att.type}]` })
        }
        continue
      }

      events.push({ ...base, contentType: 'text', text: msg.text ?? '' })
    }
  }
  return events
}
