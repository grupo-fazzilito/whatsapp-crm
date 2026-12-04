import 'server-only'
import { tenantDb } from '@/lib/db/tenant'
import { hasRole } from '@/lib/workspace/constants'
import { buildReport } from '@/lib/reports/service'
import { resolveRange, type ReportRange } from '@/lib/reports/range'
import type { ReportPayload } from '@/lib/reports/types'
import { originReport } from '@/lib/origin/server'
import { createReportExportNow } from '@/lib/reports/exports'
import type { McpActor } from '@/lib/mcp/actor'
import type { AppLocale } from '@/i18n/config'
import type { AssistantTool } from './tools'

// Marian's own tools: today at a glance (compared with yesterday) and the
// day's report as a PDF (free on every plan). Admins see the whole business;
// everyone else sees their own numbers (the report's personal view).

export interface DayFigures {
  conversations: number
  answered: number
  unanswered: number
  orders: number
  revenue: number
  bookings: number
}

export interface DaySummary {
  date: string
  timeZone: string
  currency: string
  scope: 'workspace' | 'personal'
  today: DayFigures
  yesterday: DayFigures
  /** Contacts created today, by first touch (admins only). */
  newContacts: { total: number; bySource: { source: string; count: number }[]; topAds: { ad: string; count: number }[]; topLinks: { link: string; count: number }[] } | null
  tasksDueToday: number
  /** Open deals (admins only). */
  openDeals: number | null
}

function figures(r: ReportPayload): DayFigures {
  return {
    conversations: r.attention.conversationsStarted,
    answered: r.attention.answered,
    unanswered: r.attention.unansweredNow.count,
    orders: r.sales?.ordersCount ?? 0,
    revenue: r.sales?.revenue ?? 0,
    bookings: (r.sales?.bookingsByStatus ?? []).reduce((n, s) => n + s.count, 0),
  }
}

function dayBefore(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export async function daySummary(actor: McpActor, now = new Date()): Promise<DaySummary> {
  const ws = actor.workspace
  const admin = hasRole(actor.role, 'admin')
  const scope = admin ? 'workspace' : 'personal'
  const today = resolveRange('today', ws.timezone, now) as ReportRange
  const yDate = dayBefore(today.fromDate)
  const yesterday = resolveRange('custom', ws.timezone, now, { from: yDate, to: yDate }) as ReportRange
  const report = (range: ReportRange) =>
    buildReport({ workspace: ws, userId: actor.user.id, scope, range, channelId: null, agentId: null, teamId: null, now }).then((r) => {
      if (!r.ok) throw new Error(r.error)
      return r.report
    })
  const db = tenantDb(ws.id)
  const [t, y, origin, tasksDueToday, openDeals] = await Promise.all([
    report(today),
    report(yesterday),
    admin ? originReport(ws.id, { from: today.from, to: today.to }) : Promise.resolve(null),
    db.tasks.count({
      where: { status: 'open', due_at: { lt: today.to }, ...(admin ? {} : { assignee_user_id: actor.user.id }) },
    }),
    admin ? db.deals.count({ where: { status: 'open' } }) : Promise.resolve(null),
  ])
  return {
    date: today.fromDate,
    timeZone: today.timeZone,
    currency: ws.currency,
    scope,
    today: figures(t),
    yesterday: figures(y),
    newContacts: origin
      ? {
          total: origin.totals.contacts,
          bySource: origin.bySource.filter((r) => r.contacts > 0).map((r) => ({ source: r.key, count: r.contacts })),
          topAds: origin.byAd.slice(0, 5).map((r) => ({ ad: r.label ?? r.key, count: r.contacts })),
          topLinks: origin.byLink.slice(0, 5).map((r) => ({ link: r.label ?? r.key, count: r.contacts })),
        }
      : null,
    tasksDueToday,
    openDeals,
  }
}

/** Today's report as a PDF (free on every plan); waits until the file is ready. */
export async function dayReportPdf(actor: McpActor, locale: AppLocale): Promise<{ ok: true; url: string } | { ok: false }> {
  const r = await createReportExportNow(actor.workspace.id, actor.user.id, {
    preset: 'today',
    from: null,
    to: null,
    channelId: null,
    agentId: null,
    teamId: null,
    scope: hasRole(actor.role, 'admin') ? 'workspace' : 'personal',
    locale,
  })
  return r.ok ? { ok: true, url: `/api/reports/exports/${r.id}` } : { ok: false }
}

export function dayTools(actor: McpActor, locale: AppLocale): AssistantTool[] {
  return [
    {
      name: 'day_summary',
      title: 'How the day is going',
      description: "Today in the business's time zone compared with yesterday: conversations, answered and unanswered, orders, income, bookings, new contacts (leads) by origin, tasks due and open deals. Use it for «¿cómo va mi día?» and any question about today.",
      parameters: { type: 'object', properties: {} },
      write: false,
      run: async () => JSON.stringify(await daySummary(actor)),
    },
    {
      name: 'day_report_pdf',
      title: "Today's report as a PDF",
      description: 'Builds the PDF report of today (free) and returns its download link. Use it only when the person asks for a PDF or a report file.',
      parameters: { type: 'object', properties: {} },
      write: false,
      run: async () => JSON.stringify(await dayReportPdf(actor, locale)),
    },
  ]
}
