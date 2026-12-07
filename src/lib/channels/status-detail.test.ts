import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/i18n/translate'
import { REGISTER_FAILED, WEBHOOK_FAILED, statusDetailText } from './status-detail'

const es = createTranslator('es')
const en = createTranslator('en')

describe('statusDetailText', () => {
  it('translates the connection failures, keeping Meta’s error', () => {
    expect(statusDetailText(`${REGISTER_FAILED}(#133005) PIN mismatch`, es)).toBe('No se pudo registrar el número en WhatsApp: (#133005) PIN mismatch')
    expect(statusDetailText(`${REGISTER_FAILED}(#133005) PIN mismatch`, en)).toBe('The number couldn’t be registered on WhatsApp: (#133005) PIN mismatch')
    expect(statusDetailText(`${WEBHOOK_FAILED}timeout`, es)).toMatch(/^No se pudo activar la recepción de mensajes de Meta: timeout\./)
  })

  it('reads the English sentences older rows have', () => {
    expect(statusDetailText('Number registration failed: boom', es)).toBe('No se pudo registrar el número en WhatsApp: boom')
    expect(statusDetailText('Webhook subscription failed: x', es)).toMatch(/^No se pudo activar/)
  })

  it('maps the known codes and leaves anything else as is', () => {
    expect(statusDetailText('paused', es)).toBe(es('channels.card.pausedNote'))
    expect(statusDetailText('plan_limit', en)).toBe(en('channels.plan.disabled'))
    expect(statusDetailText('reply_not_allowed', es)).toBe(es('channels.telegram.business.replyNotAllowed'))
    expect(statusDetailText('algo más', es)).toBe('algo más')
  })

  it('has every connect error in both languages', () => {
    for (const key of ['conflict', 'numberTaken', 'noPhone', 'readNumbers', 'readNumber', 'codeRejected', 'notConfigured', 'metaError', 'sessionExpired', 'selectOne']) {
      expect(es(`channels.errors.${key}`)).not.toBe(`channels.errors.${key}`)
      expect(en(`channels.errors.${key}`)).not.toBe(es(`channels.errors.${key}`))
    }
  })
})
