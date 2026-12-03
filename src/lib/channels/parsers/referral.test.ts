import { describe, expect, it } from 'vitest'
import { parseWhatsAppWebhook, waReferral, type WaWebhookBody } from './whatsapp'
import { metaReferral, parseMetaMessagingWebhook, type MetaMessagingBody } from './meta-messaging'

const wa = (messages: object[]): WaWebhookBody => ({
  object: 'whatsapp_business_account',
  entry: [{ id: 'WABA', changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PN1' }, contacts: [{ wa_id: '51999888777', profile: { name: 'Ana' } }], messages } as never }] }],
})

describe('WhatsApp referral (Click-to-WhatsApp ads, posts)', () => {
  it('carries the ad of a Click-to-WhatsApp message', () => {
    const [ev] = parseWhatsAppWebhook(
      wa([
        {
          from: '51999888777',
          id: 'wamid.ad',
          timestamp: '1700000000',
          type: 'text',
          text: { body: 'Hola, quiero info' },
          referral: {
            source_url: 'https://fb.me/abc',
            source_id: '120210000000',
            source_type: 'ad',
            headline: 'Promo navidad',
            body: '2x1 en pizzas',
            media_type: 'image',
            image_url: 'https://img/1.jpg',
            ctwa_clid: 'ARAkLk',
          },
        },
      ]),
    )
    expect(ev).toMatchObject({
      kind: 'message',
      text: 'Hola, quiero info',
      referral: {
        sourceType: 'ad',
        sourceId: '120210000000',
        headline: 'Promo navidad',
        body: '2x1 en pizzas',
        sourceUrl: 'https://fb.me/abc',
        mediaUrl: 'https://img/1.jpg',
        ctwaClid: 'ARAkLk',
      },
    })
  })

  it('maps posts, prefers the thumbnail and leaves messages without referral untouched', () => {
    expect(waReferral({ source_type: 'post', source_id: 'P1', thumbnail_url: 'https://t', video_url: 'https://v' })).toMatchObject({ sourceType: 'post', sourceId: 'P1', mediaUrl: 'https://t' })
    expect(waReferral({})).toBeNull()
    expect(waReferral(undefined)).toBeNull()
    const [ev] = parseWhatsAppWebhook(wa([{ from: '51999888777', id: 'w2', timestamp: '1', type: 'text', text: { body: 'hola' } }]))
    expect(ev).not.toHaveProperty('referral')
  })
})

const page = (messaging: object[], object = 'page'): MetaMessagingBody => ({ object, entry: [{ id: 'PAGE1', time: 1, messaging: messaging as never }] })

describe('Messenger / Instagram referral', () => {
  it('turns a messaging_referrals event into a referral event', () => {
    const events = parseMetaMessagingWebhook(
      page([{ sender: { id: 'PSID1' }, recipient: { id: 'PAGE1' }, timestamp: 5, referral: { ref: 'abc234', source: 'SHORTLINK', type: 'OPEN_THREAD' } }]),
    )
    expect(events).toEqual([
      { kind: 'referral', channelExternalId: 'PAGE1', from: { externalId: 'PSID1' }, timestamp: 5, referral: expect.objectContaining({ sourceType: 'other', ref: 'abc234', sourceId: null }) },
    ])
  })

  it('reads ads (source ADS, ad_id, ads_context_data) on a message', () => {
    const [ev] = parseMetaMessagingWebhook(
      page(
        [
          {
            sender: { id: 'IGSID' },
            recipient: { id: 'IG1' },
            timestamp: 9,
            message: {
              mid: 'm1',
              text: 'Precio?',
              referral: { source: 'ADS', type: 'OPEN_THREAD', ad_id: 'AD77', ads_context_data: { ad_title: 'Zapatillas', photo_url: 'https://p', post_id: 'POST1' } },
            },
          },
        ],
        'instagram',
      ),
    )
    expect(ev).toMatchObject({ kind: 'message', text: 'Precio?', referral: { sourceType: 'ad', sourceId: 'AD77', headline: 'Zapatillas', mediaUrl: 'https://p' } })
  })

  it('reads the referral of a Get Started postback and ignores empty ones', () => {
    const [ev] = parseMetaMessagingWebhook(
      page([{ sender: { id: 'P' }, recipient: { id: 'PAGE1' }, timestamp: 1, postback: { title: 'Empezar', payload: 'GET_STARTED', referral: { ref: 'flyer1', source: 'SHORTLINK' } } }]),
    )
    expect(ev).toMatchObject({ kind: 'message', interactiveReplyId: 'GET_STARTED', referral: { sourceType: 'other', ref: 'flyer1' } })
    expect(metaReferral({ source: 'SHORTLINK', type: 'OPEN_THREAD' })).toBeNull()
    expect(parseMetaMessagingWebhook(page([{ sender: { id: 'P' }, recipient: { id: 'PAGE1' }, timestamp: 1, referral: { source: 'CUSTOMER_CHAT_PLUGIN' } }]))).toEqual([])
  })
})
