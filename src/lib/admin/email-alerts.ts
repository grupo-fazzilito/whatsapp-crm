import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { COMPANY } from '@/lib/company'
import { emailConfigured, sendEmail } from '@/lib/email/send'
import { createTranslator } from '@/i18n/translate'
import { disabledTypes, emailSettings, notificationLink, notificationVars } from './notifications'

const KEY = 'admin_notifications'
/** Older ones are skipped (e.g. after email was down for days). */
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const BATCH = 50

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Cron: the super admin notifications not emailed yet go out in one email
 * (each run claims its rows first, so two runs never send the same one).
 * Types turned off in Settings → Notifications are skipped, like in the bell.
 */
export async function sendAdminEmailAlerts(now = new Date()): Promise<{ sent: number; skipped: number }> {
  const claimed = await prisma.$queryRaw<{ id: string; type: string; data: unknown; workspace_id: string | null; created_at: Date }[]>`
    UPDATE public.platform_notifications
       SET emailed_at = ${now}
     WHERE id IN (
       SELECT id FROM public.platform_notifications
        WHERE emailed_at IS NULL
        ORDER BY created_at
        LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED)
     RETURNING id, type, data, workspace_id, created_at`
  if (!claimed.length) return { sent: 0, skipped: 0 }

  const row = await prisma.platform_settings.findUnique({ where: { key: KEY } })
  const settings = emailSettings(row?.value, COMPANY.email)
  const off = new Set<string>(disabledTypes(row?.value))
  const due = claimed
    .filter((n) => !off.has(n.type) && now.getTime() - new Date(n.created_at).getTime() <= MAX_AGE_MS)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  if (!settings.email || !due.length || !emailConfigured()) return { sent: 0, skipped: claimed.length }

  const ids = [...new Set(due.map((n) => n.workspace_id).filter((x): x is string => !!x))]
  const names = new Map(
    (ids.length ? await prisma.workspaces.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : []).map((w) => [w.id, w.name]),
  )
  const t = createTranslator('es')
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/$/, '')
  const items = due.map((n) => {
    const key = n.type.replace(/\./g, '_')
    const vars = notificationVars(n.type, (n.data ?? {}) as Record<string, unknown>, n.workspace_id ? names.get(n.workspace_id) ?? null : null)
    const when = new Date(n.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })
    return { title: t(`admin.notify.types.${key}.title`, vars), body: t(`admin.notify.types.${key}.body`, vars), when, link: `${base}${notificationLink(n.type)}` }
  })

  const subject = items.length === 1 ? `Whasalia · ${items[0].title}` : t('admin.notify.email.subject', { n: items.length })
  const text = items.map((i) => `${i.title}\n${i.body}\n${i.when} · ${i.link}`).join('\n\n')
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
<p style="font-size:18px;font-weight:800;margin:0 0 16px">Whas<span style="color:#10b981">alia</span> · ${esc(t('admin.notify.email.heading'))}</p>
${items
  .map(
    (i) => `<div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;margin-bottom:10px">
<p style="margin:0;font-weight:700">${esc(i.title)}</p>
<p style="margin:4px 0 0;color:#475569;font-size:14px">${esc(i.body)}</p>
<p style="margin:6px 0 0;font-size:12px;color:#94a3b8">${esc(i.when)} · <a href="${esc(i.link)}" style="color:#059669">${esc(t('admin.notify.email.open'))}</a></p>
</div>`,
  )
  .join('\n')}
<p style="font-size:12px;color:#94a3b8;margin-top:16px">${esc(t('admin.notify.email.footer'))}</p>
</div>`
  try {
    await sendEmail({ to: settings.emailTo, subject, text, html })
  } catch (err) {
    // Hand them back so the next run tries again (they expire after a day).
    await prisma.platform_notifications.updateMany({ where: { id: { in: due.map((n) => n.id) } }, data: { emailed_at: null } })
    throw err
  }
  return { sent: due.length, skipped: claimed.length - due.length }
}
