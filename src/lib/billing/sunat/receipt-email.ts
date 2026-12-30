// The receipt email: the boleta / factura itself in HTML (issuer, customer,
// lines, totals, amount in words, QR and hash), as the printed receipt shows
// it, with its PDF and XML attached. Pure: receipts.ts fetches the document
// from api-sunat and sends it.

/** What api-sunat returns for GET /v1/boletas/{id} or /v1/invoices/{id} (the fields used here). */
export interface ApiReceipt {
  tipo_documento?: string | null
  serie: string
  correlativo: string | number
  numero_completo?: string | null
  fecha_emision: string
  moneda?: string | null
  mto_oper_gravadas?: string | number | null
  mto_igv?: string | number | null
  mto_imp_venta: string | number
  codigo_hash?: string | null
  detalles?: { codigo?: string; descripcion?: string; unidad?: string; cantidad?: string | number; mto_precio_unitario?: string | number; mto_valor_unitario?: string | number }[] | null
  client?: { tipo_documento?: string | null; numero_documento?: string | null; razon_social?: string | null; direccion?: string | null } | null
  company?: {
    ruc?: string | null
    razon_social?: string | null
    nombre_comercial?: string | null
    direccion?: string | null
    distrito?: string | null
    provincia?: string | null
    departamento?: string | null
    telefono?: string | null
    email?: string | null
    web?: string | null
  } | null
}

export const QR_CID = 'receipt-qr'

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const money = (v: unknown) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** SUNAT catalog 06 → label on the receipt. */
export function docLabel(code: unknown): string {
  return ({ '0': 'DOC. NO DOM.', '1': 'DNI', '4': 'C.E.', '6': 'RUC', '7': 'PASAPORTE', A: 'CED. DIPL.' } as Record<string, string>)[String(code ?? '')] ?? 'DOC.'
}

export function currencySymbol(code: unknown): string {
  const c = String(code || 'PEN').toUpperCase()
  return c === 'PEN' ? 'S/' : c === 'USD' ? 'US$' : c === 'EUR' ? '€' : c
}

const currencyName = (code: unknown) => {
  const c = String(code || 'PEN').toUpperCase()
  return c === 'USD' ? 'DÓLARES AMERICANOS' : c === 'EUR' ? 'EUROS' : 'SOLES'
}

const UNITS = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE']
const TENS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA']
const HUNDREDS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS']

function under1000(n: number): string {
  if (n === 100) return 'CIEN'
  const h = Math.floor(n / 100)
  const r = n % 100
  const rest = r < 30 ? UNITS[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` Y ${UNITS[r % 10]}` : ''}`
  return [HUNDREDS[h], rest].filter(Boolean).join(' ')
}

function words(n: number): string {
  if (n === 0) return 'CERO'
  const millions = Math.floor(n / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1000)
  const rest = n % 1000
  return [
    millions ? (millions === 1 ? 'UN MILLÓN' : `${words(millions)} MILLONES`) : '',
    thousands ? (thousands === 1 ? 'MIL' : `${under1000(thousands)} MIL`) : '',
    rest ? under1000(rest) : '',
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/UNO MIL/g, 'UN MIL')
    .replace(/UNO MILLONES/g, 'UN MILLONES')
}

/** «TREINTA Y NUEVE CON 99/100 SOLES», as SUNAT receipts write the total. Pure. */
export function amountInWords(amount: unknown, currency: unknown = 'PEN'): string {
  const cents = Math.round(num(amount) * 100)
  return `${words(Math.floor(cents / 100))} CON ${String(cents % 100).padStart(2, '0')}/100 ${currencyName(currency)}`
}

/** The QR's text, the same one api-sunat prints on the PDF (SUNAT format). Pure. */
export function qrText(r: ApiReceipt): string {
  return [
    r.company?.ruc ?? '',
    r.tipo_documento ?? '03',
    r.serie,
    r.correlativo,
    num(r.mto_igv).toFixed(2),
    num(r.mto_imp_venta).toFixed(2),
    String(r.fecha_emision).slice(0, 10),
    r.client?.tipo_documento ?? '1',
    r.client?.numero_documento ?? '',
    '',
  ].join('|')
}

export const receiptNumber = (r: ApiReceipt) => r.numero_completo || `${r.serie}-${String(r.correlativo).padStart(8, '0')}`

const dateDMY = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso)
}

const hostOf = (web: string) => web.replace(/^https?:\/\//i, '').replace(/\/$/, '')

export interface ReceiptEmailInput {
  receipt: ApiReceipt
  kind: 'boleta' | 'factura'
  /** Name the greeting uses (the business). */
  greetingName: string
  /** Absolute URL of the logo image (emails can't carry data: images). */
  logoUrl: string | null
  /** Where the business downloads its receipts. */
  billingUrl: string
  /** Whether the QR image is attached inline (cid:QR_CID). */
  withQr: boolean
  /** Whether the PDF and XML are attached. */
  withFiles: boolean
}

/** Subject, HTML and plain text of the receipt email. Pure. */
export function renderReceiptEmail(i: ReceiptEmailInput): { subject: string; html: string; text: string } {
  const r = i.receipt
  const c = r.company ?? {}
  const cl = r.client ?? {}
  const sym = currencySymbol(r.moneda)
  const title = i.kind === 'factura' ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA'
  const short = i.kind === 'factura' ? 'factura electrónica' : 'boleta electrónica'
  const number = receiptNumber(r)
  const trade = (c.nombre_comercial ?? '').trim()
  const brand = trade && trade.toLowerCase() !== (c.razon_social ?? '').trim().toLowerCase() ? trade : ''
  const place = [c.distrito, c.provincia, c.departamento].filter(Boolean).join(' - ')
  const lines = (r.detalles ?? []).map((d) => {
    const qty = num(d.cantidad) || 1
    const unit = d.mto_precio_unitario != null ? num(d.mto_precio_unitario) : num(d.mto_valor_unitario) * 1.18
    return { description: d.descripcion ?? '', qty, unit, total: unit * qty }
  })
  const web = c.web ? hostOf(c.web) : ''
  const total = `${sym} ${money(r.mto_imp_venta)}`
  const subject = `${i.kind === 'factura' ? 'Factura' : 'Boleta'} electrónica ${number} · ${brand || c.razon_social || 'Whasalia'}`

  const font = "font-family:Arial,Helvetica,sans-serif;"
  const cell = `${font}font-size:13px;color:#1f2937;`
  const muted = `${font}font-size:12px;color:#6b7280;`
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(`Tu ${short} ${number} por ${total}, aceptada por SUNAT.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
  <tr><td style="${cell}padding:0 4px 16px;">Hola, ${esc(i.greetingName)}:<br>Esta es tu ${esc(short)}, aceptada por SUNAT. ${i.withFiles ? 'También va adjunta en PDF y XML.' : ''}</td></tr>
  <tr><td style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:24px;">

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="top" style="${cell}">
        ${i.logoUrl ? `<img src="${esc(i.logoUrl)}" alt="${esc(brand || c.razon_social || '')}" height="40" style="display:block;height:40px;width:auto;border:0;margin-bottom:10px;">` : ''}
        ${brand ? `<div style="${font}font-size:18px;font-weight:bold;color:#111827;">${esc(brand.toUpperCase())}</div>` : ''}
        <div style="${font}font-size:${brand ? '13px' : '18px'};font-weight:bold;color:#374151;">${esc((c.razon_social ?? '').toUpperCase())}</div>
        <div style="${muted}line-height:1.5;margin-top:4px;">
          ${esc(c.direccion ?? '')}${place ? `<br>${esc(place)}` : ''}
          ${c.telefono ? `<br>Teléfono: ${esc(c.telefono)}` : ''}${c.email ? `<br>${esc(c.email)}` : ''}${web ? `<br>${esc(web)}` : ''}
        </div>
      </td>
      <td valign="top" align="right" width="200" style="width:200px;">
        <table role="presentation" cellpadding="0" cellspacing="0" style="border:2px solid #111827;border-radius:8px;"><tr><td align="center" style="${font}padding:12px 14px;color:#111827;">
          <div style="font-size:13px;font-weight:bold;">RUC ${esc(c.ruc ?? '')}</div>
          <div style="font-size:12px;font-weight:bold;margin:6px 0;background:#111827;color:#ffffff;padding:6px 8px;border-radius:4px;">${title}</div>
          <div style="font-size:15px;font-weight:bold;">${esc(number)}</div>
        </td></tr></table>
      </td>
    </tr></table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;"><tr>
      <td valign="top" style="${cell}padding:12px 0;line-height:1.6;">
        <b>${i.kind === 'factura' ? 'Señor(es)' : 'Cliente'}:</b> ${esc(cl.razon_social ?? '')}<br>
        <b>${esc(docLabel(cl.tipo_documento))}:</b> ${esc(cl.numero_documento ?? '')}
        ${cl.direccion ? `<br><b>Dirección:</b> ${esc(cl.direccion)}` : ''}
      </td>
      <td valign="top" align="right" style="${cell}padding:12px 0;line-height:1.6;">
        <b>Fecha de emisión:</b> ${esc(dateDMY(r.fecha_emision))}<br>
        <b>Moneda:</b> ${esc(currencyName(r.moneda).charAt(0) + currencyName(r.moneda).slice(1).toLowerCase())}
        ${i.kind === 'factura' ? '<br><b>Forma de pago:</b> Contado' : ''}
      </td>
    </tr></table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
      <tr>
        <th align="left" style="${muted}font-weight:bold;text-transform:uppercase;padding:8px 6px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">Descripción</th>
        <th align="center" style="${muted}font-weight:bold;text-transform:uppercase;padding:8px 6px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">Cant.</th>
        <th align="right" style="${muted}font-weight:bold;text-transform:uppercase;padding:8px 6px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">P. unit.</th>
        <th align="right" style="${muted}font-weight:bold;text-transform:uppercase;padding:8px 6px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">Importe</th>
      </tr>
      ${lines
        .map(
          (l) => `<tr>
        <td style="${cell}padding:10px 6px;border-bottom:1px solid #f3f4f6;">${esc(l.description)}</td>
        <td align="center" style="${cell}padding:10px 6px;border-bottom:1px solid #f3f4f6;">${esc(l.qty)}</td>
        <td align="right" style="${cell}padding:10px 6px;border-bottom:1px solid #f3f4f6;white-space:nowrap;">${sym} ${money(l.unit)}</td>
        <td align="right" style="${cell}padding:10px 6px;border-bottom:1px solid #f3f4f6;white-space:nowrap;">${sym} ${money(l.total)}</td>
      </tr>`,
        )
        .join('')}
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;"><tr>
      <td valign="top" style="${cell}padding-top:4px;">
        ${i.withQr ? `<img src="cid:${QR_CID}" alt="Código QR del comprobante" width="110" height="110" style="display:block;width:110px;height:110px;border:0;">` : ''}
      </td>
      <td valign="top" align="right">
        <table role="presentation" cellpadding="0" cellspacing="0">
          <tr><td style="${cell}padding:3px 12px;">Op. gravadas</td><td align="right" style="${cell}padding:3px 0;white-space:nowrap;">${sym} ${money(r.mto_oper_gravadas)}</td></tr>
          <tr><td style="${cell}padding:3px 12px;">IGV (18%)</td><td align="right" style="${cell}padding:3px 0;white-space:nowrap;">${sym} ${money(r.mto_igv)}</td></tr>
          <tr><td style="${font}font-size:15px;font-weight:bold;color:#111827;padding:8px 12px;border-top:2px solid #111827;">Total</td><td align="right" style="${font}font-size:15px;font-weight:bold;color:#111827;padding:8px 0;border-top:2px solid #111827;white-space:nowrap;">${esc(total)}</td></tr>
        </table>
      </td>
    </tr></table>

    <div style="${cell}margin-top:14px;padding:10px 12px;background:#f9fafb;border-radius:6px;"><b>SON:</b> ${esc(amountInWords(r.mto_imp_venta, r.moneda))}</div>

    <div style="${muted}font-size:11px;line-height:1.5;margin-top:16px;">
      Representación impresa de la ${esc(short)}.${r.codigo_hash ? `<br>Resumen (hash): ${esc(r.codigo_hash)}` : ''}${web ? `<br>Consulte su comprobante en: ${esc(web)}` : ''}
    </div>
  </td></tr>
  <tr><td style="${muted}padding:16px 4px;line-height:1.6;" align="center">
    También la encuentras en <a href="${esc(i.billingUrl)}" style="color:#059669;">Configuración → Facturación</a>.<br>Gracias por usar Whasalia.
  </td></tr>
</table>
</td></tr></table>
</body></html>`

  const text = [
    `Hola, ${i.greetingName}:`,
    '',
    `Esta es tu ${short}, aceptada por SUNAT.${i.withFiles ? ' Va adjunta en PDF y XML.' : ''}`,
    '',
    `${title} ${number}`,
    `${brand ? `${brand} · ` : ''}${c.razon_social ?? ''} · RUC ${c.ruc ?? ''}`,
    `${i.kind === 'factura' ? 'Señor(es)' : 'Cliente'}: ${cl.razon_social ?? ''} · ${docLabel(cl.tipo_documento)} ${cl.numero_documento ?? ''}`,
    `Fecha de emisión: ${dateDMY(r.fecha_emision)}`,
    '',
    ...lines.map((l) => `${l.description} · ${l.qty} × ${sym} ${money(l.unit)} = ${sym} ${money(l.total)}`),
    '',
    `Op. gravadas: ${sym} ${money(r.mto_oper_gravadas)}`,
    `IGV (18%): ${sym} ${money(r.mto_igv)}`,
    `Total: ${total}`,
    `SON: ${amountInWords(r.mto_imp_venta, r.moneda)}`,
    '',
    `También la encuentras en Configuración → Facturación: ${i.billingUrl}`,
    '',
    'Gracias por usar Whasalia.',
  ].join('\n')

  return { subject, html, text }
}
