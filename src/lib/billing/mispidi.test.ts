import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { mispidiConfig, noticeSessionId, receiptFrom, toStatus, verifyWebhook } = await import('./mispidi')

describe('Mispidi', () => {
  it('needs every credential; live names its host, test mode uses MISPIDI_TEST_* on the sandbox', () => {
    const keys = { MISPIDI_SHORT_NAME: 'a', MISPIDI_PASSWORD: 'b', MISPIDI_AGREEMENT_ID: 'c', MISPIDI_WEBHOOK_SECRET: 'd' }
    expect(mispidiConfig({})).toBeNull()
    expect(mispidiConfig(keys)).toBeNull()
    expect(mispidiConfig({ ...keys, MISPIDI_BASE_URL: 'https://api.example.com/' })).toMatchObject({ baseUrl: 'https://api.example.com', agreementId: 'c' })
    expect(mispidiConfig(keys, true)).toBeNull()
    const test = { MISPIDI_TEST_SHORT_NAME: 'ta', MISPIDI_TEST_PASSWORD: 'tb', MISPIDI_TEST_AGREEMENT_ID: 'tc', MISPIDI_TEST_WEBHOOK_SECRET: 'td' }
    expect(mispidiConfig(test, true)).toMatchObject({ baseUrl: 'https://sandbox.api.spidipagos.com', agreementId: 'tc', webhookSecret: 'td' })
    expect(mispidiConfig(test)).toBeNull()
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

  it('reads the receipt as the simulator sends it, and with the documented field names', () => {
    const sim = {
      status: 'paid',
      session_payment: {
        payment_method: 'immediate_debit',
        payment_details: { banco: '0134', cedula: '12345678', nombre: 'Ana Pérez', telefono: '04121234567' },
        receiver_credits: { owner: { amount_ves_credited: 5.94, bank_commissions_ves: 0.06, receive_date: '2026-12-12T03:57:38.855Z', bank_reference_id: '1201|0.06' } },
        receiver_credits_summary: { total_amount_ves_credited: 5.94, total_bank_commissions_ves: 0.06 },
      },
    }
    expect(receiptFrom(sim)).toEqual({
      transaction_id: null, payer: 'Ana Pérez', document: '12345678', method: 'immediate_debit', bank: 'Banesco', reference: '1201',
      amount_ves: 6, bcv_rate: null, date: '2026-12-12T03:57:38.855Z', url: null,
    })
    const documented = {
      session_payment: {
        payment_method: 'mobile_payment',
        payment_details: { payer_name: 'Luis Rojas', payer_identifier: 'V-87654321', bank_name: 'Mercantil', bank_reference_id: '998877|0.50', amount_ves: '2580.5', bcv_rate_usd_ves: '430.08', action_date: '2026-12-12T10:00:00Z' },
        spidi_transaction_id: 1296,
        spidi_transaction_url: 'https://spidi.example/t1',
      },
    }
    expect(receiptFrom(documented)).toMatchObject({
      transaction_id: '1296', payer: 'Luis Rojas', document: 'V-87654321', bank: 'Mercantil', reference: '998877',
      amount_ves: 2580.5, bcv_rate: 430.08, method: 'mobile_payment', url: 'https://spidi.example/t1',
    })
    expect(receiptFrom({ status: 'pending' })).toBeNull()
    expect(receiptFrom({ session_payment: { payment_details: null } })).toBeNull()
  })
})
