import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { getPlatformSetting } from '@/lib/platform/settings'
import { getSunatConfig, type StoredSunatSettings } from './config'
import { isTestCharge, sunatProduction } from './receipts'

// Superadmin → Facturación Perú: every Peru charge of a month (Culqi and
// special plans) with its SUNAT receipt, or without one yet.

export type PeruRowStatus = 'accepted' | 'issued' | 'pending' | 'error' | 'rejected' | 'none'
export const PERU_STATUSES: readonly PeruRowStatus[] = ['accepted', 'issued', 'pending', 'error', 'rejected', 'none']

export interface PeruInvoiceRow {
  invoice_id: string
  business: string
  workspace_id: string
  reason: string | null
  amount_cents: number
  created_at: string
  status: PeruRowStatus
  kind: string | null
  /** "B001-42" once SUNAT numbered it */
  number: string | null
  customer: { doc_number: string | null; name: string | null; email: string | null }
  attempts: number
  error: string | null
  next_try_at: string | null
  /** «Emitir» / «Reintentar» makes sense (SUNAT on, charged after it was turned on, not accepted; a sandbox charge only while SUNAT is in beta). */
  can_retry: boolean
  /** A Culqi sandbox charge (no real money): left out of the totals and the accountant's CSV. */
  test: boolean
}

/** First instant of a YYYY-MM month and of the next one, in Lima time (UTC-5, no DST). */
export function limaMonthRange(month: string): { from: Date; to: Date } {
  const [y, m] = month.split('-').map(Number)
  const from = new Date(Date.UTC(y, m - 1, 1, 5))
  const to = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1, 5))
  return { from, to }
}

interface Customer { doc_number?: string; name?: string; email?: string }

export async function peruInvoices(month: string): Promise<{ rows: PeruInvoiceRow[]; enabled: boolean; since: string | null; production: boolean | null }> {
  const { from, to } = limaMonthRange(month)
  const [settings, invoices] = await Promise.all([
    getPlatformSetting<StoredSunatSettings>('sunat'),
    prisma.subscription_invoices.findMany({
      where: { created_at: { gte: from, lt: to }, currency: 'PEN', amount_cents: { gt: 0 } },
      orderBy: { created_at: 'desc' },
      include: {
        workspaces: { select: { name: true } },
        sunat_receipts: true,
      },
    }),
  ])
  const enabled = !!settings?.enabled
  const since = settings?.since ? new Date(settings.since) : null
  const accounts = await prisma.billing_accounts.findMany({
    where: { workspace_id: { in: [...new Set(invoices.filter((i) => !i.sunat_receipts).map((i) => i.workspace_id))] } },
    select: { workspace_id: true, doc_number: true, legal_name: true, email: true },
  })
  const accountOf = new Map(accounts.map((a) => [a.workspace_id, a]))
  // api-sunat's beta / production, read only when there are sandbox charges to decide on.
  const cfg = enabled && invoices.some((i) => isTestCharge(i.invoice_id)) ? await getSunatConfig() : null
  const production = cfg ? await sunatProduction(cfg) : null
  const rows = invoices.map((inv): PeruInvoiceRow => {
    const r = inv.sunat_receipts
    const c = (r?.customer ?? {}) as Customer
    const acc = accountOf.get(inv.workspace_id)
    const test = isTestCharge(inv.invoice_id)
    const status: PeruRowStatus = r ? (PERU_STATUSES.includes(r.status as PeruRowStatus) ? (r.status as PeruRowStatus) : 'pending') : 'none'
    return {
      invoice_id: inv.invoice_id,
      business: inv.workspaces.name,
      workspace_id: inv.workspace_id,
      reason: inv.reason,
      amount_cents: inv.amount_cents,
      created_at: new Date(inv.created_at).toISOString(),
      status,
      kind: r?.kind ?? null,
      number: r?.numero ? `${r.serie}-${r.numero}` : null,
      customer: r
        ? { doc_number: c.doc_number ?? null, name: c.name ?? null, email: c.email ?? null }
        : { doc_number: acc?.doc_number ?? null, name: acc?.legal_name ?? null, email: acc?.email ?? null },
      attempts: r?.attempts ?? 0,
      error: r?.sunat_description ?? r?.last_error ?? null,
      next_try_at: r && r.status !== 'accepted' ? new Date(r.next_try_at).toISOString() : null,
      can_retry: enabled && status !== 'accepted' && !!since && new Date(inv.created_at).getTime() >= since.getTime() && (!test || production === false),
      test,
    }
  })
  return { rows, enabled, since: since?.toISOString() ?? null, production }
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** For the accountant: one line per charge of the month. */
export function peruInvoicesCsv(rows: PeruInvoiceRow[]): string {
  const head = ['fecha', 'negocio', 'comprobante', 'numero', 'documento_cliente', 'cliente', 'total_soles', 'estado', 'error']
  const lines = rows.filter((r) => !r.test).map((r) => [
    r.created_at,
    r.business,
    r.kind ?? '',
    r.number ?? '',
    r.customer.doc_number ?? '',
    r.customer.name ?? '',
    (r.amount_cents / 100).toFixed(2),
    r.status,
    r.error ?? '',
  ].map(csvCell).join(','))
  return '\uFEFF' + [head.join(','), ...lines].join('\n') + '\n'
}
