import { describe, expect, it } from 'vitest'
import { payOnSiteRule } from './prompt'
import type { BusinessContext } from './context'

const svc = (name: string, price: number, pay_on_site: boolean | null = null) =>
  ({ id: name, name, description: null, price, price_is_from: false, duration_minutes: 30, category: null, is_active: true, pay_on_site }) as BusinessContext['services'][number]
const ctx = (store: Record<string, unknown> | undefined, services: BusinessContext['services']) =>
  ({ workspace: { settings: store ? { store } : {} }, services }) as unknown as Pick<BusinessContext, 'services' | 'workspace'>

describe('AI agent and «Pagar en el local»', () => {
  it('says nothing while paying at the business is allowed', () => {
    expect(payOnSiteRule(ctx(undefined, [svc('Corte', 30)]))).toBe('')
    expect(payOnSiteRule(ctx({ pay_on_site: true }, [svc('Corte', 30)]))).toBe('')
    // Free services are never paid.
    expect(payOnSiteRule(ctx({ pay_on_site: false }, [svc('Evaluación', 0)]))).toBe('')
  })

  it('store setting off: every paid service is paid in advance', () => {
    const rule = payOnSiteRule(ctx({ pay_on_site: false }, [svc('Corte', 30), svc('Barba', 20)]))
    expect(rule).toContain('every paid service')
    expect(rule).toContain('NOT available')
  })

  it('per service choice wins over the store', () => {
    const rule = payOnSiteRule(ctx({ pay_on_site: true }, [svc('Corte', 30), svc('Tinte', 80, false)]))
    expect(rule).toContain('"Tinte" is paid in advance')
    expect(rule).not.toContain('Corte')
    expect(payOnSiteRule(ctx({ pay_on_site: false }, [svc('Corte', 30, true)]))).toBe('')
  })
})
