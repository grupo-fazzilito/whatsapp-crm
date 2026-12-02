import { describe, expect, it } from 'vitest'
import { apiDocument, igvOf, issueDate, lineBases, receiptDraft } from './draft'

const account = { doc_type: 1, doc_number: '12345678', legal_name: 'Ana Pérez', address: 'Av. Lima 123', email: 'ana@example.com' }
const invoice = { amount_cents: 3990, tokens: 2000, period_start: '2026-12-01T17:00:00Z', period_end: '2027-01-01T17:00:00Z' }

describe('receiptDraft', () => {
  it('DNI → boleta with the plan line', () => {
    const r = receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account })
    expect(r).toMatchObject({ ok: true, draft: { kind: 'boleta', total_cents: 3990, customer: { doc_type: '1', doc_number: '12345678' } } })
    if (!r.ok) return
    expect(r.draft.lines).toEqual([{ code: 'PLAN', description: 'Plan mensual Whasalia: 2,000 créditos (01/12/2026 al 01/01/2027)', total_cents: 3990 }])
  })

  it('RUC → factura; extra credits on their own line', () => {
    const r = receiptDraft({ invoice: { ...invoice, amount_cents: 5480 }, overage: { credits: 1000, cents: 1490 }, account: { ...account, doc_type: 2, doc_number: '20123456789' } })
    if (!r.ok) throw new Error('expected a draft')
    expect(r.draft.kind).toBe('factura')
    expect(r.draft.customer.doc_type).toBe('6')
    expect(r.draft.lines.map((l) => [l.code, l.total_cents])).toEqual([['PLAN', 3990], ['EXTRA', 1490]])
  })

  it('final charge (only extra credits), CE and passport', () => {
    const r = receiptDraft({ invoice: { ...invoice, amount_cents: 745, tokens: 0 }, overage: { credits: 500, cents: 745 }, account: { ...account, doc_type: 3, doc_number: 'X1234567' } })
    if (!r.ok) throw new Error('expected a draft')
    expect(r.draft.lines.map((l) => l.code)).toEqual(['EXTRA'])
    expect(r.draft.customer.doc_type).toBe('4')
    const p = receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account: { ...account, doc_type: 4 } })
    expect(p.ok && p.draft.customer.doc_type).toBe('7')
  })

  it('no billing details or nothing charged → no receipt', () => {
    expect(receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account: null })).toEqual({ ok: false, error: 'no_account' })
    expect(receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account: { ...account, doc_number: null } })).toEqual({ ok: false, error: 'no_account' })
    expect(receiptDraft({ invoice: { ...invoice, amount_cents: 0 }, overage: { credits: 0, cents: 0 }, account })).toEqual({ ok: false, error: 'zero_amount' })
  })
})

describe('lineBases (api-sunat adds 18 % per line, rounded to the cent)', () => {
  it('S/ 39.90 → base 33.81 + IGV 6.09', () => {
    expect(lineBases([3990])).toEqual({ bases: [3381], total: 3990 })
    expect(igvOf(3381)).toBe(609)
  })

  it('two lines always add up to the charge', () => {
    for (let plan = 100; plan <= 20_000; plan += 7) {
      for (const extra of [1, 149, 745, 1490, 2235, 13_411]) {
        expect(lineBases([plan, extra]).total).toBe(plan + extra)
      }
    }
  })

  it('one line is exact or one cent off', () => {
    let exact = 0
    for (let t = 1; t <= 50_000; t++) {
      const { total } = lineBases([t])
      expect(Math.abs(total - t)).toBeLessThanOrEqual(1)
      if (total === t) exact++
    }
    expect(exact / 50_000).toBeGreaterThan(0.8)
  })
})

describe('apiDocument', () => {
  it('boleta body for api-sunat', () => {
    const r = receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account })
    if (!r.ok) throw new Error('expected a draft')
    expect(apiDocument(r.draft, { companyId: 3, branchId: 4, serie: 'B001', date: '2026-12-01' })).toEqual({
      company_id: 3,
      branch_id: 4,
      serie: 'B001',
      fecha_emision: '2026-12-01',
      moneda: 'PEN',
      tipo_operacion: '0101',
      metodo_envio: 'individual',
      client: { tipo_documento: '1', numero_documento: '12345678', razon_social: 'Ana Pérez', direccion: 'Av. Lima 123', email: 'ana@example.com' },
      detalles: [{ codigo: 'PLAN', descripcion: r.draft.lines[0].description, unidad: 'ZZ', cantidad: 1, mto_valor_unitario: 33.81, porcentaje_igv: 18, tip_afe_igv: '10' }],
    })
  })

  it('factura is paid in cash (contado)', () => {
    const r = receiptDraft({ invoice, overage: { credits: 0, cents: 0 }, account: { ...account, doc_type: 2, doc_number: '20123456789' } })
    if (!r.ok) throw new Error('expected a draft')
    const body = apiDocument(r.draft, { companyId: 1, branchId: 1, serie: 'F001', date: '2026-12-01' })
    expect(body).toMatchObject({ forma_pago_tipo: 'Contado', client: { tipo_documento: '6' } })
    expect(body).not.toHaveProperty('metodo_envio')
  })
})

describe('issueDate', () => {
  it('Peru date of the charge; today when it is older than two days', () => {
    expect(issueDate(new Date('2026-12-02T03:00:00Z'), new Date('2026-12-02T10:00:00Z'))).toBe('2026-12-01')
    expect(issueDate(new Date('2026-11-20T15:00:00Z'), new Date('2026-12-02T15:00:00Z'))).toBe('2026-12-02')
  })
})
