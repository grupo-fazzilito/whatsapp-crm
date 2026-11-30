// Nubefact (SUNAT e-invoicing) — building the boleta/factura JSON from an
// order. Pure (tested). Prices in Whasalia include IGV.
//
// Codes from Nubefact's manual: tipo_de_comprobante 1 factura / 2 boleta;
// cliente_tipo_de_documento 6 RUC, 1 DNI, 4 CE, 7 pasaporte, "-" varios;
// moneda 1 PEN / 2 USD; tipo_de_igv 1 gravado, 8 exonerado, 9 inafecto;
// unidad_de_medida NIU (product) / ZZ (service). Line sums must match the
// totals exactly.

export type DocType = 'boleta' | 'factura'
export type IgvMode = 'gravado' | 'exonerado' | 'inafecto'
export type CustomerDocType = '6' | '1' | '4' | '7' | '-'

export interface InvoiceLineInput {
  name: string
  quantity: number
  /** Price per unit, IGV included. */
  unitPrice: number
  service?: boolean
  code?: string | null
}

export interface InvoiceCustomer {
  docType: CustomerDocType
  docNumber: string | null
  name: string
  address: string | null
  email: string | null
}

export interface InvoiceInput {
  docType: DocType
  serie: string
  numero: number
  customer: InvoiceCustomer
  currency: string
  igv: IgvMode
  igvPercent: number
  lines: InvoiceLineInput[]
  /** Discount on the whole order, IGV included: spread over the lines. */
  discount: number
  issueDate: Date
  /** Time zone for the issue date (Lima). */
  timeZone?: string
  note?: string | null
  /** Our own unique code (the order id), so a retry can't double-issue. */
  uniqueCode?: string | null
}

/** Boletas from S/ 700 need the customer's document (SUNAT). */
export const BOLETA_ANONYMOUS_LIMIT = 700

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const r10 = (n: number) => Math.round(n * 1e10) / 1e10

export type InvoiceIssue = 'no_lines' | 'ruc_required' | 'business_name_required' | 'address_required' | 'document_required' | 'bad_document' | 'bad_serie' | 'bad_currency' | 'zero_total'

/** What's missing or wrong before calling Nubefact. */
export function validateInvoice(input: InvoiceInput): InvoiceIssue[] {
  const out: InvoiceIssue[] = []
  if (!input.lines.length) out.push('no_lines')
  const prefix = input.docType === 'factura' ? 'F' : 'B'
  if (!new RegExp(`^${prefix}[A-Z0-9]{3}$`).test(input.serie)) out.push('bad_serie')
  if (input.currency !== 'PEN' && input.currency !== 'USD') out.push('bad_currency')
  const c = input.customer
  const total = invoiceTotals(input).total
  if (total <= 0) out.push('zero_total')
  if (input.docType === 'factura') {
    if (c.docType !== '6' || !/^(10|15|16|17|20)\d{9}$/.test(c.docNumber ?? '')) out.push('ruc_required')
    if (!c.name.trim()) out.push('business_name_required')
    if (!c.address?.trim()) out.push('address_required')
  } else {
    if (c.docType === '-' && total >= BOLETA_ANONYMOUS_LIMIT && input.currency === 'PEN') out.push('document_required')
    if (c.docType === '1' && !/^\d{8}$/.test(c.docNumber ?? '')) out.push('bad_document')
    if (c.docType === '6' && !/^\d{11}$/.test(c.docNumber ?? '')) out.push('bad_document')
    if ((c.docType === '4' || c.docType === '7') && !/^[A-Za-z0-9]{6,15}$/.test(c.docNumber ?? '')) out.push('bad_document')
  }
  return out
}

interface Line {
  name: string
  quantity: number
  total: number
  service: boolean
  code: string | null
}

/** Lines with the discount spread proportionally (the last line takes the rounding). */
function discounted(input: InvoiceInput): Line[] {
  const lines = input.lines
    .filter((l) => l.quantity > 0)
    .map((l) => ({ name: l.name, quantity: l.quantity, total: r2(l.unitPrice * l.quantity), service: !!l.service, code: l.code ?? null }))
  const gross = r2(lines.reduce((a, l) => a + l.total, 0))
  const discount = Math.min(Math.max(0, r2(input.discount)), gross)
  if (!discount || !gross) return lines
  const target = r2(gross - discount)
  let acc = 0
  return lines.map((l, i) => {
    const total = i === lines.length - 1 ? r2(target - acc) : r2((l.total * target) / gross)
    acc = r2(acc + total)
    return { ...l, total }
  })
}

export function invoiceTotals(input: InvoiceInput) {
  const p = input.igvPercent / 100
  let gravada = 0
  let igv = 0
  let total = 0
  const items = discounted(input).map((l) => {
    const sub = input.igv === 'gravado' ? r2(l.total / (1 + p)) : l.total
    const lineIgv = input.igv === 'gravado' ? r2(l.total - sub) : 0
    gravada = r2(gravada + sub)
    igv = r2(igv + lineIgv)
    total = r2(total + l.total)
    return { ...l, subtotal: sub, igv: lineIgv }
  })
  return { items, gravada, igv, total }
}

function ddmmyyyy(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}-${get('month')}-${get('year')}`
}

/** The generar_comprobante body. */
export function nubefactPayload(input: InvoiceInput, opts: { sendToSunat?: boolean } = {}) {
  const t = invoiceTotals(input)
  const tipoIgv = input.igv === 'gravado' ? 1 : input.igv === 'exonerado' ? 8 : 9
  const c = input.customer
  return {
    operacion: 'generar_comprobante',
    tipo_de_comprobante: input.docType === 'factura' ? 1 : 2,
    serie: input.serie,
    numero: input.numero,
    sunat_transaction: 1,
    cliente_tipo_de_documento: c.docType,
    cliente_numero_de_documento: c.docType === '-' ? '-' : (c.docNumber ?? ''),
    cliente_denominacion: (c.name.trim() || 'CLIENTES VARIOS').slice(0, 100),
    cliente_direccion: (c.address ?? '').slice(0, 100),
    cliente_email: c.email ?? '',
    cliente_email_1: '',
    cliente_email_2: '',
    fecha_de_emision: ddmmyyyy(input.issueDate, input.timeZone ?? 'America/Lima'),
    fecha_de_vencimiento: '',
    moneda: input.currency === 'USD' ? 2 : 1,
    tipo_de_cambio: '',
    porcentaje_de_igv: input.igvPercent,
    descuento_global: '',
    total_descuento: '',
    total_anticipo: '',
    total_gravada: input.igv === 'gravado' ? t.gravada : '',
    total_inafecta: input.igv === 'inafecto' ? t.total : '',
    total_exonerada: input.igv === 'exonerado' ? t.total : '',
    total_igv: t.igv,
    total_gratuita: '',
    total_otros_cargos: '',
    total: t.total,
    percepcion_tipo: '',
    percepcion_base_imponible: '',
    total_percepcion: '',
    total_incluido_percepcion: '',
    detraccion: false,
    observaciones: (input.note ?? '').slice(0, 1000),
    documento_que_se_modifica_tipo: '',
    documento_que_se_modifica_serie: '',
    documento_que_se_modifica_numero: '',
    tipo_de_nota_de_credito: '',
    tipo_de_nota_de_debito: '',
    enviar_automaticamente_a_la_sunat: opts.sendToSunat ?? true,
    enviar_automaticamente_al_cliente: false,
    codigo_unico: (input.uniqueCode ?? '').slice(0, 20),
    condiciones_de_pago: '',
    medio_de_pago: '',
    placa_vehiculo: '',
    orden_compra_servicio: '',
    tabla_personalizada_codigo: '',
    formato_de_pdf: '',
    items: t.items.map((l) => ({
      unidad_de_medida: l.service ? 'ZZ' : 'NIU',
      codigo: (l.code ?? '').slice(0, 250),
      descripcion: l.name.slice(0, 250),
      cantidad: l.quantity,
      valor_unitario: r10(l.subtotal / l.quantity),
      precio_unitario: r10(l.total / l.quantity),
      descuento: '',
      subtotal: l.subtotal,
      tipo_de_igv: tipoIgv,
      igv: l.igv,
      total: l.total,
      anticipo_regularizacion: false,
      anticipo_documento_serie: '',
      anticipo_documento_numero: '',
    })),
  }
}
