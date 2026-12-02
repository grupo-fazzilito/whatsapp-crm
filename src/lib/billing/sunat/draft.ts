// What goes on the SUNAT receipt of a plan charge: boleta or factura, the
// customer (from the billing details) and one line per concept, totals in
// cents with IGV included. Pure.

export type ReceiptKind = 'boleta' | 'factura'

export interface ReceiptCustomer {
  /** SUNAT catalog 06: 1 DNI, 4 CE, 6 RUC, 7 passport */
  doc_type: '1' | '4' | '6' | '7'
  doc_number: string
  name: string
  address: string | null
  email: string | null
}

export interface ReceiptLine {
  code: string
  description: string
  /** Total of the line with IGV, in cents. */
  total_cents: number
}

export interface ReceiptDraft {
  kind: ReceiptKind
  customer: ReceiptCustomer
  lines: ReceiptLine[]
  total_cents: number
}

export interface DraftInput {
  invoice: { amount_cents: number; tokens: number; period_start: Date | string | null; period_end: Date | string | null }
  overage: { credits: number; cents: number }
  account: { doc_type: number | null; doc_number: string | null; legal_name: string | null; address: string | null; email: string | null } | null
}

export type DraftError = 'no_account' | 'zero_amount'

/** Whasalia doc types (billing account) → SUNAT catalog 06. */
const SUNAT_DOC: Record<number, ReceiptCustomer['doc_type']> = { 1: '1', 2: '6', 3: '4', 4: '7' }

const day = (d: Date | string) => {
  const x = new Date(d)
  // Dates as seen in Peru (UTC-5, no daylight saving).
  const p = new Date(x.getTime() - 5 * 3_600_000)
  return `${String(p.getUTCDate()).padStart(2, '0')}/${String(p.getUTCMonth() + 1).padStart(2, '0')}/${p.getUTCFullYear()}`
}

const n = (v: number) => v.toLocaleString('en-US')

export function receiptDraft({ invoice, overage, account }: DraftInput): { ok: true; draft: ReceiptDraft } | { ok: false; error: DraftError } {
  if (invoice.amount_cents <= 0) return { ok: false, error: 'zero_amount' }
  const docType = account?.doc_type != null ? SUNAT_DOC[account.doc_type] : undefined
  if (!account || !docType || !account.doc_number || !account.legal_name) return { ok: false, error: 'no_account' }

  const extra = Math.min(Math.max(0, overage.cents), invoice.amount_cents)
  const plan = invoice.amount_cents - extra
  const lines: ReceiptLine[] = []
  if (plan > 0) {
    const period = invoice.period_start && invoice.period_end ? ` (${day(invoice.period_start)} al ${day(invoice.period_end)})` : ''
    lines.push({
      code: 'PLAN',
      description: invoice.tokens > 0 ? `Plan mensual Whasalia: ${n(invoice.tokens)} créditos${period}` : `Plan mensual Whasalia${period}`,
      total_cents: plan,
    })
  }
  if (extra > 0) {
    lines.push({
      code: 'EXTRA',
      description: overage.credits > 0 ? `Créditos adicionales Whasalia: ${n(overage.credits)} créditos` : 'Créditos adicionales Whasalia',
      total_cents: extra,
    })
  }

  return {
    ok: true,
    draft: {
      kind: docType === '6' ? 'factura' : 'boleta',
      customer: {
        doc_type: docType,
        doc_number: account.doc_number,
        name: account.legal_name,
        address: account.address || null,
        email: account.email || null,
      },
      lines,
      total_cents: invoice.amount_cents,
    },
  }
}

/** IGV (18 %) api-sunat adds to a line whose value without IGV is `base` cents (rounded to the cent, half up). */
export const igvOf = (base: number) => Math.floor((base * 18 + 50) / 100)

const lineTotal = (base: number) => base + igvOf(base)
/** A half-cent IGV could round either way in api-sunat's float math: avoided when possible. */
const doubtful = (base: number) => (base * 18) % 100 === 50

/** Bases whose total with IGV is within `slack` cents of `target`, closest first. */
function candidates(target: number, slack: number): number[] {
  const guess = Math.round(target / 1.18)
  const out: number[] = []
  for (let b = Math.max(0, guess - 4); b <= guess + 4; b++) if (Math.abs(lineTotal(b) - target) <= slack) out.push(b)
  return out.sort((a, b) => Math.abs(lineTotal(a) - target) - Math.abs(lineTotal(b) - target) || Number(doubtful(a)) - Number(doubtful(b)))
}

/**
 * Values without IGV for the lines, so that api-sunat (base rounded to the
 * cent + 18 % rounded to the cent, per line) adds up to what was charged:
 * lines may move a cent between them when one can't be reached exactly. A
 * single line that can't be reached ends one cent off. Returns the bases and
 * the total the receipt will show.
 */
export function lineBases(totals: number[]): { bases: number[]; total: number } {
  const solve = (i: number, carry: number): number[] | null => {
    if (i === totals.length) return carry === 0 ? [] : null
    for (const b of candidates(totals[i] + carry, i === totals.length - 1 ? 0 : 2)) {
      const rest = solve(i + 1, totals[i] + carry - lineTotal(b))
      if (rest) return [b, ...rest]
    }
    return null
  }
  const bases = solve(0, 0) ?? totals.map((t) => candidates(t, 1)[0])
  return { bases, total: bases.reduce((s, b) => s + lineTotal(b), 0) }
}

/** YYYY-MM-DD in Peru (UTC-5). */
export function limaDate(d: Date): string {
  return new Date(d.getTime() - 5 * 3_600_000).toISOString().slice(0, 10)
}

/**
 * Issue date: the day of the charge, or today when the charge is older than
 * two days (SUNAT takes facturas up to 3 days after their date).
 */
export function issueDate(chargedAt: Date, now: Date): string {
  return now.getTime() - chargedAt.getTime() > 2 * 86_400_000 ? limaDate(now) : limaDate(chargedAt)
}

/** Body of POST /v1/boletas or /v1/invoices in api-sunat. */
export function apiDocument(draft: ReceiptDraft, opts: { companyId: number; branchId: number; serie: string; date: string }) {
  const { bases } = lineBases(draft.lines.map((l) => l.total_cents))
  const c = draft.customer
  return {
    company_id: opts.companyId,
    branch_id: opts.branchId,
    serie: opts.serie,
    fecha_emision: opts.date,
    moneda: 'PEN',
    tipo_operacion: '0101',
    ...(draft.kind === 'boleta' ? { metodo_envio: 'individual' } : { forma_pago_tipo: 'Contado' }),
    client: {
      tipo_documento: c.doc_type,
      numero_documento: c.doc_number,
      razon_social: c.name.slice(0, 255),
      ...(c.address ? { direccion: c.address.slice(0, 255) } : {}),
      ...(c.email ? { email: c.email } : {}),
    },
    detalles: draft.lines.map((l, i) => ({
      codigo: l.code,
      descripcion: l.description.slice(0, 255),
      unidad: 'ZZ',
      cantidad: 1,
      mto_valor_unitario: bases[i] / 100,
      porcentaje_igv: 18,
      tip_afe_igv: '10',
    })),
  }
}
