import { describe, expect, it } from 'vitest'
import { amountInWords, docLabel, qrText, receiptNumber, renderReceiptEmail, type ApiReceipt } from './receipt-email'

const receipt: ApiReceipt = {
  tipo_documento: '03',
  serie: 'B001',
  correlativo: '12',
  fecha_emision: '2026-12-29T00:00:00.000000Z',
  moneda: 'PEN',
  mto_oper_gravadas: '33.89',
  mto_igv: '6.10',
  mto_imp_venta: '39.99',
  codigo_hash: 'abc123=',
  detalles: [{ descripcion: 'Plan mensual Whasalia: 2,000 créditos', cantidad: 1, mto_valor_unitario: 33.89, mto_precio_unitario: 39.99 }],
  client: { tipo_documento: '4', numero_documento: '001234567', razon_social: 'Ana <b>Ruiz</b>', direccion: 'Av. Lima 123' },
  company: { ruc: '20616065484', razon_social: 'GRUPO FAZZILITO E.I.R.L.', nombre_comercial: 'Whasalia', direccion: 'Av. Daniel Alcides Carrión 1886', distrito: 'Huancayo', provincia: 'Huancayo', departamento: 'Junín', email: 'support@whasalia.com', web: 'https://whasalia.com/' },
}

describe('amountInWords', () => {
  it.each([
    [39.99, 'TREINTA Y NUEVE CON 99/100 SOLES'],
    [0.5, 'CERO CON 50/100 SOLES'],
    [21, 'VEINTIUNO CON 00/100 SOLES'],
    [100, 'CIEN CON 00/100 SOLES'],
    [115.2, 'CIENTO QUINCE CON 20/100 SOLES'],
    [1000, 'MIL CON 00/100 SOLES'],
    [2501.01, 'DOS MIL QUINIENTOS UNO CON 01/100 SOLES'],
    [21000, 'VEINTIUN MIL CON 00/100 SOLES'],
    [1_000_000, 'UN MILLÓN CON 00/100 SOLES'],
    [3_200_045.7, 'TRES MILLONES DOSCIENTOS MIL CUARENTA Y CINCO CON 70/100 SOLES'],
  ])('%s → %s', (n, w) => expect(amountInWords(n)).toBe(w))

  it('names the currency', () => expect(amountInWords('10', 'USD')).toBe('DIEZ CON 00/100 DÓLARES AMERICANOS'))
})

describe('receipt email', () => {
  it('QR text in the SUNAT format, same as the printed receipt', () => {
    expect(qrText(receipt)).toBe('20616065484|03|B001|12|6.10|39.99|2026-12-29|4|001234567|')
    expect(receiptNumber(receipt)).toBe('B001-00000012')
    expect(docLabel('4')).toBe('C.E.')
  })

  it('the email is the boleta itself: issuer, customer, lines, totals, words, QR and hash', () => {
    const m = renderReceiptEmail({ receipt, kind: 'boleta', greetingName: 'Tienda Ana', logoUrl: 'https://www.whasalia.com/images/logo/whasalia-logo.png', billingUrl: 'https://www.whasalia.com/settings?tab=invoicing', withQr: true, withFiles: true })
    expect(m.subject).toBe('Boleta electrónica B001-00000012 · Whasalia')
    for (const s of ['WHASALIA', 'GRUPO FAZZILITO E.I.R.L.', 'RUC 20616065484', 'BOLETA DE VENTA ELECTRÓNICA', 'B001-00000012', 'C.E.:</b> 001234567', '29/12/2026', 'Plan mensual Whasalia: 2,000 créditos', 'S/ 33.89', 'S/ 6.10', 'S/ 39.99', 'TREINTA Y NUEVE CON 99/100 SOLES', 'cid:receipt-qr', 'abc123=', 'Consulte su comprobante en: whasalia.com', 'adjunta en PDF y XML', 'whasalia-logo.png']) {
      expect(m.html).toContain(s)
    }
    // Customer text is escaped; no «PEN» on it.
    expect(m.html).toContain('Ana &lt;b&gt;Ruiz&lt;/b&gt;')
    expect(m.html).not.toContain('<b>Ruiz</b>')
    expect(m.html).not.toMatch(/PEN\s/)
    expect(m.text).toContain('Total: S/ 39.99')
  })

  it('a factura says so; without QR or files those parts are left out', () => {
    const m = renderReceiptEmail({ receipt: { ...receipt, tipo_documento: '01', serie: 'F001', client: { tipo_documento: '6', numero_documento: '20123456789', razon_social: 'Empresa SAC' } }, kind: 'factura', greetingName: 'Empresa', logoUrl: null, billingUrl: 'https://x', withQr: false, withFiles: false })
    expect(m.subject).toBe('Factura electrónica F001-00000012 · Whasalia')
    expect(m.html).toContain('FACTURA ELECTRÓNICA')
    expect(m.html).toContain('RUC:</b> 20123456789')
    expect(m.html).toContain('Forma de pago:</b> Contado')
    expect(m.html).not.toContain('cid:')
    expect(m.html).not.toContain('<img')
    expect(m.html).not.toContain('adjunta')
  })
})
