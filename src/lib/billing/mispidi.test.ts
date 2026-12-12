import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { mispidiConfig, noticeSessionId, toStatus, verifyWebhook } = await import('./mispidi')

describe('Mispidi', () => {
  it('needs every credential; the sandbox is the default host', () => {
    expect(mispidiConfig({})).toBeNull()
    expect(mispidiConfig({ MISPIDI_SHORT_NAME: 'a', MISPIDI_PASSWORD: 'b', MISPIDI_AGREEMENT_ID: 'c', MISPIDI_WEBHOOK_SECRET: 'd' })).toMatchObject({
      baseUrl: 'https://sandbox.api.spidipagos.com',
      agreementId: 'c',
    })
  })

  it('maps statuses (crypto still confirming is not paid)', () => {
    expect(toStatus('paid')).toBe('paid')
    expect(toStatus('paid_pending')).toBe('pending')
    expect(toStatus('expired')).toBe('expired')
    expect(toStatus(undefined)).toBe('pending')
  })

  it('accepts only notices signed with the webhook secret, and not stale ones', () => {
    const body = JSON.stringify({ event: 'payment_session.paid', data: { session_id: 's1' } })
    const now = Date.now()
    const ts = String(Math.floor(now / 1000))
    const sig = createHmac('sha256', 'whsec').update(`${ts}.${body}`).digest('hex')
    expect(verifyWebhook('whsec', body, sig, ts, now)).toBe(true)
    expect(verifyWebhook('other', body, sig, ts, now)).toBe(false)
    expect(verifyWebhook('whsec', body + ' ', sig, ts, now)).toBe(false)
    expect(verifyWebhook('whsec', body, null, ts, now)).toBe(false)
    expect(verifyWebhook('whsec', body, sig, ts, now + 60 * 60_000)).toBe(false)
  })
  it("checks a notice as Mispidi's simulator signs it: ISO timestamp, session in data.session_payment.id", () => {
    const body = '{"event":"payment_session.paid","data":{"session_payment":{"id":"ses_946736dbf5fb4682","origin":"button","amount_reference":6}}}'
    const ts = '2026-12-12T03:46:59.537Z'
    const now = Date.parse(ts) + 5_000
    const sig = createHmac('sha256', 'whsec').update(`${ts}.${body}`).digest('hex')
    expect(verifyWebhook('whsec', body, sig, ts, now)).toBe(true)
    expect(verifyWebhook('whsec', body, sig, ts, now + 60 * 60_000)).toBe(false)
    expect(noticeSessionId(JSON.parse(body))).toBe('ses_946736dbf5fb4682')
    expect(noticeSessionId({ data: { session_id: 's1' } })).toBe('s1')
    expect(noticeSessionId({ data: {} })).toBeNull()
    expect(noticeSessionId(null)).toBeNull()
  })
})
