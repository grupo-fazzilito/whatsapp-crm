import 'server-only'
import { prisma } from '@/lib/db/prisma'

// Platform admin: Venezuela's credit purchases, and the monthly file for the
// allied company that issues the Venezuelan invoices.

export interface AdminPurchaseRow {
  id: string
  workspace_id: string
  business: string
  owner_email: string | null
  legal_name: string | null
  doc_number: string | null
  credits: number
  amount_usd: number
  bcv_rate: number | null
  amount_ves: number | null
  status: string
  session_id: string | null
  created_at: string
  paid_at: string | null
}

/** 'YYYY-MM' → its first moment and the next month's, in Caracas (UTC−4). */
export function caracasMonth(month: string): { from: Date; to: Date } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(month)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  if (mo < 1 || mo > 12) return null
  return { from: new Date(Date.UTC(y, mo - 1, 1, 4)), to: new Date(Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, 1, 4)) }
}

/** Purchases created in the month (all statuses), newest first. Test-mode purchases (Mispidi's sandbox) are left out. */
export async function adminPurchases(month: string): Promise<AdminPurchaseRow[]> {
  const range = caracasMonth(month)
  if (!range) return []
  const rows = await prisma.credit_purchases.findMany({
    where: { created_at: { gte: range.from, lt: range.to }, test: false },
    orderBy: { created_at: 'desc' },
    take: 5000,
    include: { workspaces: { select: { name: true, billing_accounts: { select: { legal_name: true, doc_number: true, email: true } } } } },
  })
  const wsIds = [...new Set(rows.map((r) => r.workspace_id))]
  const owners = wsIds.length
    ? await prisma.workspace_members.findMany({ where: { workspace_id: { in: wsIds }, role: 'owner' }, select: { workspace_id: true, users: { select: { email: true } } }, orderBy: { created_at: 'asc' } })
    : []
  const ownerEmail = new Map<string, string>()
  for (const o of owners) if (!ownerEmail.has(o.workspace_id) && o.users?.email) ownerEmail.set(o.workspace_id, o.users.email)

  return rows.map((r) => {
    const rate = r.bcv_rate == null ? null : Number(r.bcv_rate)
    const usd = r.amount_cents / 100
    const acc = r.workspaces?.billing_accounts
    return {
      id: r.id,
      workspace_id: r.workspace_id,
      business: r.workspaces?.name ?? '',
      owner_email: acc?.email ?? ownerEmail.get(r.workspace_id) ?? null,
      legal_name: acc?.legal_name ?? null,
      doc_number: acc?.doc_number ?? null,
      credits: r.credits,
      amount_usd: usd,
      bcv_rate: rate,
      amount_ves: rate ? Math.round(usd * rate * 100) / 100 : null,
      status: r.status,
      session_id: r.session_id,
      created_at: new Date(r.created_at).toISOString(),
      paid_at: r.paid_at ? new Date(r.paid_at).toISOString() : null,
    }
  })
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  // Keep spreadsheet formulas out (=, +, -, @ at the start).
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** The paid purchases of the month as CSV, for the allied company that invoices them. */
export function purchasesCsv(rows: AdminPurchaseRow[]): string {
  const head = ['Fecha de pago', 'Negocio', 'Razón social', 'RIF / cédula', 'Correo', 'Créditos', 'Monto US$', 'Tasa BCV', 'Monto Bs', 'ID Mispidi', 'ID compra']
  const lines = rows
    .filter((r) => r.status === 'paid')
    .map((r) => [r.paid_at?.slice(0, 10), r.business, r.legal_name, r.doc_number, r.owner_email, r.credits, r.amount_usd.toFixed(2), r.bcv_rate ?? '', r.amount_ves?.toFixed(2) ?? '', r.session_id, r.id].map(csvCell).join(','))
  return '﻿' + [head.join(','), ...lines].join('\n') + '\n'
}
