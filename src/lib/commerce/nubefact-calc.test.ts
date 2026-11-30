import { describe, expect, it } from 'vitest'
import { invoiceTotals, nubefactPayload, validateInvoice, type InvoiceInput } from './nubefact-calc'

const base: InvoiceInput = {
  docType: 'boleta',
  serie: 'B001',
  numero: 7,
  customer: { docType: '1', docNumber: '41920371', name: 'Jorge López', address: null, email: null },
  currency: 'PEN',
  igv: 'gravado',
  igvPercent: 18,
  lines: [
    { name: 'Zapatillas', quantity: 1, unitPrice: 590 },
    { name: 'Servicio', quantity: 5, unitPrice: 23.6, service: true },
  ],
  discount: 0,
  issueDate: new Date('2026-11-30T15:00:00Z'),
}

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100

describe('Nubefact payload', () => {
  it('matches the manual example (boleta gravada)', () => {
    const p = nubefactPayload(base)
    expect(p).toMatchObject({ operacion: 'generar_comprobante', tipo_de_comprobante: 2, serie: 'B001', numero: 7, moneda: 1, cliente_tipo_de_documento: '1', total_gravada: 600, total_igv: 108, total: 708, fecha_de_emision: '30-11-2026' })
    expect(p.items[0]).toMatchObject({ unidad_de_medida: 'NIU', valor_unitario: 500, precio_unitario: 590, subtotal: 500, tipo_de_igv: 1, igv: 90, total: 590 })
    expect(p.items[1]).toMatchObject({ unidad_de_medida: 'ZZ', cantidad: 5, valor_unitario: 20, precio_unitario: 23.6, subtotal: 100, igv: 18, total: 118 })
  })

  it('line sums always match the totals, with odd prices and a discount', () => {
    const input: InvoiceInput = { ...base, lines: [{ name: 'A', quantity: 3, unitPrice: 19.9 }, { name: 'B', quantity: 1, unitPrice: 7.33 }, { name: 'Delivery', quantity: 1, unitPrice: 10, service: true }], discount: 5.5 }
    const p = nubefactPayload(input)
    expect(sum(p.items.map((i) => i.subtotal))).toBe(p.total_gravada)
    expect(sum(p.items.map((i) => i.igv))).toBe(p.total_igv)
    expect(sum(p.items.map((i) => i.total))).toBe(p.total)
    expect(p.total).toBe(Math.round((19.9 * 3 + 7.33 + 10 - 5.5) * 100) / 100)
    expect(Math.round((Number(p.total_gravada) + p.total_igv) * 100) / 100).toBe(p.total)
  })

  it('exonerado / inafecto: no IGV, totals in their own field', () => {
    const ex = nubefactPayload({ ...base, igv: 'exonerado' })
    expect(ex).toMatchObject({ total_igv: 0, total_exonerada: 708, total_gravada: '', total: 708 })
    expect(ex.items[0]).toMatchObject({ tipo_de_igv: 8, igv: 0, subtotal: 590 })
    expect(nubefactPayload({ ...base, igv: 'inafecto' }).items[0].tipo_de_igv).toBe(9)
  })

  it('factura needs RUC, business name and address; big anonymous boletas need a document', () => {
    expect(validateInvoice({ ...base, docType: 'factura', serie: 'F001' })).toEqual(expect.arrayContaining(['ruc_required', 'address_required']))
    expect(validateInvoice({ ...base, docType: 'factura', serie: 'F001', customer: { docType: '6', docNumber: '20512345678', name: 'Acme SAC', address: 'Av. Larco 123', email: null } })).toEqual([])
    expect(validateInvoice({ ...base, customer: { docType: '-', docNumber: null, name: '', address: null, email: null } })).toContain('document_required')
    expect(validateInvoice({ ...base, lines: [{ name: 'x', quantity: 1, unitPrice: 50 }], customer: { docType: '-', docNumber: null, name: '', address: null, email: null } })).toEqual([])
    expect(validateInvoice({ ...base, serie: 'F001' })).toContain('bad_serie')
    expect(validateInvoice({ ...base, customer: { ...base.customer, docNumber: '123' } })).toContain('bad_document')
  })

  it('the discount never exceeds the order', () => {
    expect(invoiceTotals({ ...base, discount: 10_000 }).total).toBe(0)
  })
})
