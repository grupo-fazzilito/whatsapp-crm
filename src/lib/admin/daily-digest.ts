import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { COMPANY } from '@/lib/company'
import { emailConfigured, sendEmail } from '@/lib/email/send'
import { createTranslator, type Translator } from '@/i18n/translate'
import { emailSettings } from './notifications'
import { complaintCode } from '@/lib/complaints/input'

// The super admin's daily report (support@ by default): one email at 6 pm
// Lima time with what happened since the previous one — sign-ups, plans,
// payments, cancellations, account deletions, complaints, tickets, channels
// and SUNAT receipts with errors. Each section names a few and sums up the rest.

const KEY = 'admin_digest'
/** Lima time (UTC-5, no DST). */
export const DIGEST_HOUR = 18
const LIMA_OFFSET_MS = 5 * 3_600_000
/** Names per section; the rest are counted («y 120 más»). */
export const LIST_MAX = 10
/** Never looks further back than this (e.g. after email was down for days). */
const MAX_WINDOW_MS = 3 * 86_400_000

export const DIGEST_SECTIONS = [
  'users', 'workspaces', 'subscriptions', 'cancellations', 'ended', 'deletions',
  'payments', 'failed', 'depleted', 'channels', 'complaints', 'tickets', 'sunat',
] as const
export type DigestSectionKey = (typeof DIGEST_SECTIONS)[number]

export interface DigestSection {
  key: DigestSectionKey
  count: number
  items: string[]
  /** e.g. the day's total charged. */
  note?: string
}

/** The Lima calendar day and hour of an instant. Pure. */
export function limaClock(now: Date): { date: string; hour: number } {
  const lima = new Date(now.getTime() - LIMA_OFFSET_MS)
  return { date: lima.toISOString().slice(0, 10), hour: lima.getUTCHours() }
}

const soles = (cents: number) => `S/ ${(cents / 100).toFixed(2)}`
const isTest = (id: string | null | undefined) => !!id && /^[a-z]{3}_test_/.test(id)

/** The owner's email of each business. */
async function ownerEmails(workspaceIds: string[]): Promise<Map<string, string>> {
  if (!workspaceIds.length) return new Map()
  const rows = await prisma.workspace_members.findMany({
    where: { workspace_id: { in: workspaceIds }, role: 'owner' },
    select: { workspace_id: true, users: { select: { email: true } } },
    orderBy: { created_at: 'asc' },
  })
  const out = new Map<string, string>()
  for (const r of rows) if (!out.has(r.workspace_id) && r.users?.email) out.set(r.workspace_id, r.users.email)
  return out
}

async function workspaceNames(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await prisma.workspaces.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
  return new Map(rows.map((w) => [w.id, w.name]))
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const dig = (o: unknown, ...path: string[]) => path.reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o)

/** Everything that happened in [from, to), section by section (only up to LIST_MAX names each). */
export async function collectDigest(from: Date, to: Date, t: Translator): Promise<DigestSection[]> {
  const win = { gte: from, lt: to }
  const take = LIST_MAX
  const [
    users, usersN, workspaces, workspacesN, subs, subsN, cancels, cancelsN, ended, endedN,
    deletions, deletionsN, payments, complaints, complaintsN, tickets, ticketsN, sunat, sunatN, notices,
  ] = await Promise.all([
    prisma.users.findMany({ where: { created_at: win }, select: { email: true }, orderBy: { created_at: 'asc' }, take }),
    prisma.users.count({ where: { created_at: win } }),
    prisma.workspaces.findMany({ where: { created_at: win }, select: { id: true, name: true }, orderBy: { created_at: 'asc' }, take }),
    prisma.workspaces.count({ where: { created_at: win } }),
    prisma.token_subscriptions.findMany({ where: { started_at: win }, select: { workspace_id: true, customer_id: true, price_cents: true }, orderBy: { started_at: 'asc' }, take }),
    prisma.token_subscriptions.count({ where: { started_at: win } }),
    prisma.token_subscriptions.findMany({ where: { cancel_requested_at: win, cancel_at_period_end: true }, select: { workspace_id: true, current_period_end: true }, take }),
    prisma.token_subscriptions.count({ where: { cancel_requested_at: win, cancel_at_period_end: true } }),
    prisma.token_subscriptions.findMany({ where: { ended_at: win }, select: { workspace_id: true, end_reason: true }, take }),
    prisma.token_subscriptions.count({ where: { ended_at: win } }),
    prisma.users.findMany({ where: { deletion_requested_at: win }, select: { email: true }, take }),
    prisma.users.count({ where: { deletion_requested_at: win } }),
    prisma.subscription_invoices.findMany({ where: { created_at: win, amount_cents: { gt: 0 } }, select: { invoice_id: true, workspace_id: true, amount_cents: true }, orderBy: { created_at: 'asc' } }),
    prisma.complaints.findMany({ where: { created_at: win }, select: { year: true, number: true, kind: true, consumer_name: true, email: true }, orderBy: { created_at: 'asc' }, take }),
    prisma.complaints.count({ where: { created_at: win } }),
    prisma.support_tickets.findMany({ where: { created_at: win }, select: { number: true, subject: true, workspace_id: true }, orderBy: { created_at: 'asc' }, take }),
    prisma.support_tickets.count({ where: { created_at: win } }),
    prisma.sunat_receipts.findMany({ where: { updated_at: win, status: { in: ['error', 'rejected'] } }, select: { workspace_id: true, serie: true, numero: true, status: true, last_error: true, sunat_description: true }, take }),
    prisma.sunat_receipts.count({ where: { updated_at: win, status: { in: ['error', 'rejected'] } } }),
    // Failed charges, businesses out of credits and channel changes only exist as notifications.
    prisma.platform_notifications.findMany({
      where: { created_at: win, type: { in: ['payment.failed', 'tokens.depleted', 'channel.connected', 'channel.disconnected', 'channel.removed'] } },
      select: { type: true, workspace_id: true, data: true },
      orderBy: { created_at: 'asc' },
    }),
  ])

  const wsIds = [...new Set([...subs, ...cancels, ...ended, ...payments, ...tickets, ...sunat, ...notices].map((r) => r.workspace_id).filter((x): x is string => !!x))]
  const ownerIds = [...new Set([...workspaces.map((w) => w.id), ...[...subs, ...cancels, ...ended].map((r) => r.workspace_id)])]
  const [names, owners] = await Promise.all([workspaceNames(wsIds), ownerEmails(ownerIds)])
  const biz = (id: string | null) => (id ? names.get(id) ?? '—' : '—')
  const who = (id: string) => owners.get(id) ?? biz(id)
  const test = ` (${t('admin.digest.test')})`
  const date = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString('es-PE', { timeZone: 'America/Lima', dateStyle: 'medium' }) : '—')

  const realPayments = payments.filter((p) => !isTest(p.invoice_id))
  const testPayments = payments.length - realPayments.length
  const failed = notices.filter((n) => n.type === 'payment.failed')
  const depleted = notices.filter((n) => n.type === 'tokens.depleted')
  const channels = notices.filter((n) => n.type.startsWith('channel.'))

  return [
    { key: 'users', count: usersN, items: users.map((u) => u.email) },
    { key: 'workspaces', count: workspacesN, items: workspaces.map((w) => `${w.name} · ${owners.get(w.id) ?? '—'}`) },
    { key: 'subscriptions', count: subsN, items: subs.map((s) => `${who(s.workspace_id)} · ${biz(s.workspace_id)} · ${soles(s.price_cents)}${isTest(s.customer_id) ? test : ''}`) },
    { key: 'cancellations', count: cancelsN, items: cancels.map((s) => `${who(s.workspace_id)} · ${biz(s.workspace_id)} · ${t('admin.digest.until', { date: date(s.current_period_end) })}`) },
    { key: 'ended', count: endedN, items: ended.map((s) => `${who(s.workspace_id)} · ${biz(s.workspace_id)} · ${t(`admin.digest.reason.${s.end_reason === 'payment_failed' ? 'payment_failed' : 'canceled'}`)}`) },
    { key: 'deletions', count: deletionsN, items: deletions.map((u) => u.email) },
    {
      key: 'payments',
      count: realPayments.length,
      items: realPayments.slice(0, take).map((p) => `${biz(p.workspace_id)} · ${soles(p.amount_cents)}`),
      note: realPayments.length || testPayments
        ? [realPayments.length ? t('admin.digest.total', { amount: soles(realPayments.reduce((s, p) => s + p.amount_cents, 0)) }) : '', testPayments ? t('admin.digest.testPayments', { n: testPayments }) : ''].filter(Boolean).join(' · ')
        : undefined,
    },
    { key: 'failed', count: failed.length, items: failed.slice(0, take).map((n) => `${biz(n.workspace_id)}${str(dig(n.data, 'payment', 'error')) ? ` · ${str(dig(n.data, 'payment', 'error'))}` : ''}`) },
    { key: 'depleted', count: depleted.length, items: depleted.slice(0, take).map((n) => biz(n.workspace_id)) },
    {
      key: 'channels',
      count: channels.length,
      items: channels.slice(0, take).map((n) => `${biz(n.workspace_id)} · ${str(dig(n.data, 'channel', 'type')) || '—'} · ${t(`admin.digest.channel.${n.type.split('.')[1]}`)}`),
    },
    { key: 'complaints', count: complaintsN, items: complaints.map((c) => `N.° ${complaintCode(c.number, c.year)} · ${t(`admin.digest.kind.${c.kind === 'queja' ? 'queja' : 'reclamo'}`)} · ${c.consumer_name} · ${c.email}`) },
    { key: 'tickets', count: ticketsN, items: tickets.map((s) => `#${s.number} · ${s.subject} · ${biz(s.workspace_id)}`) },
    { key: 'sunat', count: sunatN, items: sunat.map((r) => `${biz(r.workspace_id)} · ${r.numero ? `${r.serie}-${r.numero}` : r.serie} · ${(r.sunat_description ?? r.last_error ?? r.status).slice(0, 120)}`) },
  ]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const LINKS: Record<DigestSectionKey, string> = {
  users: '/admin-panel/clients', workspaces: '/admin-panel/clients', subscriptions: '/admin-panel/subscriptions',
  cancellations: '/admin-panel/subscriptions', ended: '/admin-panel/subscriptions', deletions: '/admin-panel/clients',
  payments: '/admin-panel/pe-invoices', failed: '/admin-panel/subscriptions', depleted: '/admin-panel/billing',
  channels: '/admin-panel/clients', complaints: '/admin-panel/complaints', tickets: '/admin-panel/support', sunat: '/admin-panel/pe-invoices',
}

/** The email: a summary table, then each section with up to LIST_MAX names and «y N más». Pure. */
export function renderDigest(sections: DigestSection[], ctx: { t: Translator; date: string; base: string }): { subject: string; text: string; html: string } {
  const { t, base } = ctx
  const busy = sections.filter((s) => s.count > 0)
  const day = new Date(`${ctx.date}T12:00:00Z`).toLocaleDateString('es-PE', { timeZone: 'UTC', dateStyle: 'long' })
  const summary = busy.length
    ? busy.map((s) => t(`admin.digest.sections.${s.key}`, { n: s.count })).slice(0, 3).join(' · ')
    : t('admin.digest.quiet')
  const subject = t('admin.digest.subject', { date: day, summary })
  const more = (s: DigestSection) => Math.max(0, s.count - s.items.length)

  const text = [
    t('admin.digest.heading', { date: day }),
    '',
    ...(busy.length
      ? busy.flatMap((s) => [
          `${t(`admin.digest.sections.${s.key}`, { n: s.count })}${s.note ? ` (${s.note})` : ''}`,
          ...s.items.map((i) => `  - ${i}`),
          ...(more(s) ? [`  ${t('admin.digest.more', { n: more(s) })}`] : []),
          '',
        ])
      : [t('admin.digest.quietBody'), '']),
    t('admin.digest.footer'),
  ].join('\n')

  const row = (s: DigestSection) => `<tr>
<td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${esc(t(`admin.digest.labels.${s.key}`))}</td>
<td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;${s.count ? '' : 'color:#94a3b8'}">${s.count}</td>
</tr>`
  const block = (s: DigestSection) => `<div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;margin-bottom:10px">
<p style="margin:0;font-weight:700">${esc(t(`admin.digest.sections.${s.key}`, { n: s.count }))}</p>
${s.note ? `<p style="margin:2px 0 0;font-size:13px;color:#059669">${esc(s.note)}</p>` : ''}
${s.items.length ? `<ul style="margin:8px 0 0;padding-left:18px;color:#475569;font-size:14px">${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
${more(s) ? `<p style="margin:6px 0 0;font-size:13px;color:#475569">${esc(t('admin.digest.more', { n: more(s) }))}</p>` : ''}
<p style="margin:6px 0 0;font-size:12px"><a href="${esc(base + LINKS[s.key])}" style="color:#059669">${esc(t('admin.digest.open'))}</a></p>
</div>`

  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#0f172a">
<p style="font-size:18px;font-weight:800;margin:0 0 4px">Whas<span style="color:#10b981">alia</span> · ${esc(t('admin.digest.title'))}</p>
<p style="margin:0 0 16px;color:#64748b;font-size:13px">${esc(t('admin.digest.heading', { date: day }))}</p>
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">${sections.map(row).join('')}</table>
${busy.length ? busy.map(block).join('\n') : `<p style="color:#475569">${esc(t('admin.digest.quietBody'))}</p>`}
<p style="font-size:12px;color:#94a3b8;margin-top:16px">${esc(t('admin.digest.footer'))}</p>
</div>`
  return { subject, text, html }
}

interface Stored { last_date?: string; last_sent_at?: string }

/**
 * Cron (runs often): from 6 pm Lima, once per day, the report of everything
 * since the previous one. The day is claimed first, so two runs never send
 * it twice; a failed send gives it back for the next run.
 */
export async function sendAdminDigest(now = new Date()): Promise<{ sent: boolean; reason?: string }> {
  const { date, hour } = limaClock(now)
  if (hour < DIGEST_HOUR) return { sent: false, reason: 'not_yet' }
  if (!emailConfigured()) return { sent: false, reason: 'email_not_configured' }
  const prevRow = await prisma.platform_settings.findUnique({ where: { key: KEY } })
  const prev = (prevRow?.value ?? {}) as Stored
  if (prev.last_date === date) return { sent: false, reason: 'already_sent' }

  // Claim today: only the run that moves last_date from what it read goes on.
  const next: Stored = { last_date: date, last_sent_at: now.toISOString() }
  const claimed = prevRow
    ? await prisma.$executeRaw`UPDATE public.platform_settings SET value = ${JSON.stringify(next)}::jsonb, updated_at = now()
        WHERE key = ${KEY} AND (value->>'last_date') IS NOT DISTINCT FROM ${prev.last_date ?? null}`
    : await prisma.$executeRaw`INSERT INTO public.platform_settings (key, value) VALUES (${KEY}, ${JSON.stringify(next)}::jsonb) ON CONFLICT (key) DO NOTHING`
  if (!claimed) return { sent: false, reason: 'already_sent' }

  const settingsRow = await prisma.platform_settings.findUnique({ where: { key: 'admin_notifications' } })
  const settings = emailSettings(settingsRow?.value, COMPANY.email)
  if (!settings.email) return { sent: false, reason: 'email_off' }

  const lastSent = prev.last_sent_at ? new Date(prev.last_sent_at) : null
  const from = lastSent && now.getTime() - lastSent.getTime() <= MAX_WINDOW_MS ? lastSent : new Date(now.getTime() - 86_400_000)
  const t = createTranslator('es')
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/$/, '')
  try {
    const sections = await collectDigest(from, now, t)
    const mail = renderDigest(sections, { t, date, base })
    await sendEmail({ to: settings.emailTo, ...mail })
  } catch (err) {
    // Give the day back: the next run tries again.
    await prisma.platform_settings.update({ where: { key: KEY }, data: { value: (prevRow?.value ?? {}) as object } }).catch(() => {})
    throw err
  }
  return { sent: true }
}
