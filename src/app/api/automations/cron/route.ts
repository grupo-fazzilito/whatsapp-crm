import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { resumePendingExecution } from '@/lib/automations/engine'
import type { AutomationContext } from '@/lib/automations/engine'
import { processDueFollowups } from '@/lib/automations/followups'
import { processScheduledAutomations } from '@/lib/automations/scheduled'
import { remindAbandonedCarts } from '@/lib/orders/abandoned'
import { remindDueTasks } from '@/lib/crm/reminders'
import { processPropertyMatchJobs } from '@/lib/real-estate/leads/alerts'
import { processViewings } from '@/lib/real-estate/leads/visits'
import { runGoogleCalendarCron } from '@/lib/integrations/google/sync'
import { runCalendlyCron } from '@/lib/integrations/calendly/sync'
import { runZohoCron } from '@/lib/integrations/zoho/sync'
import { processWebhookDeliveries } from '@/lib/webhooks/deliver'
import { processPlatformWebhookDeliveries } from '@/lib/webhooks/platform'
import { runBillingCron } from '@/lib/billing/cron'
import { retentionCutoff } from '@/lib/assistant/history'
import { purgeDueAccounts } from '@/lib/account/deletion'
import { syncAllCatalogs } from '@/lib/meta-catalog/sync'
import { runSocialCron } from '@/lib/social/server'
import { runMessengerBroadcasts } from '@/lib/messenger-marketing/server'
import { runTelegramBroadcasts } from '@/lib/broadcasts/telegram'
import { runCommerceCron } from '@/lib/commerce/sync'
import { wakeDueSnoozes } from '@/lib/inbox/snooze'
import { closeInactiveConversations } from '@/lib/inbox/auto-close'
import { sendAdminDigest } from '@/lib/admin/daily-digest'

/**
 * Drain due `automation_pending_executions` rows, then fire due
 * follow-up schedules (no_reply trigger, `followup_schedules`) and due
 * «Programada» automations (time_based). Meant to be hit
 * on a schedule (Vercel Cron / external pinger) — requires a shared
 * secret via the `x-cron-secret` header to match
 * `AUTOMATION_CRON_SECRET`.
 *
 * The claim step (status = 'running') serves as a simple lock so
 * overlapping invocations don't double-process rows. Best-effort
 * only; expensive SELECT ... FOR UPDATE is avoided in favor of a
 * two-step UPDATE-by-id.
 */
export async function GET(request: Request) {
  const expected = process.env.AUTOMATION_CRON_SECRET
  if (!expected) {
    return NextResponse.json({ error: 'cron not configured' }, { status: 503 })
  }
  const supplied = request.headers.get('x-cron-secret')
  if (supplied !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Platform task: drains the parked runs of every workspace.
  let due
  try {
    due = await prisma.automation_pending_executions.findMany({
      where: { status: 'pending', run_at: { lte: new Date().toISOString() } },
      orderBy: { run_at: 'asc' },
      take: 50,
    })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 })
  }

  let processed = 0
  for (const row of due) {
    const claim = await prisma.automation_pending_executions
      .updateMany({ where: { id: row.id, workspace_id: row.workspace_id, status: 'pending' }, data: { status: 'running' } })
      .catch(() => null)
    if (!claim?.count) continue

    await resumePendingExecution({
      id: row.id as string,
      automation_id: row.automation_id as string,
      workspace_id: row.workspace_id as string,
      contact_id: (row.contact_id as string | null) ?? null,
      log_id: (row.log_id as string | null) ?? null,
      parent_step_id: (row.parent_step_id as string | null) ?? null,
      branch: (row.branch as 'yes' | 'no' | null) ?? null,
      next_step_position: row.next_step_position as number,
      context: (row.context as unknown as AutomationContext) ?? {},
    })
    processed++
  }

  let followups: { fired: number; skipped: number } | { error: string }
  try {
    followups = await processDueFollowups()
  } catch (err) {
    followups = { error: err instanceof Error ? err.message : String(err) }
  }

  // «Programada» automations whose time came (workspace time zone).
  let scheduled: Awaited<ReturnType<typeof processScheduledAutomations>> | { error: string }
  try {
    scheduled = await processScheduledAutomations()
  } catch (err) {
    scheduled = { error: err instanceof Error ? err.message : String(err) }
  }

  let abandonedCarts: { reminded: number; skipped: number } | { error: string }
  try {
    abandonedCarts = await remindAbandonedCarts()
  } catch (err) {
    abandonedCarts = { error: err instanceof Error ? err.message : String(err) }
  }

  let taskReminders: Awaited<ReturnType<typeof remindDueTasks>> | { error: string }
  try {
    taskReminders = await remindDueTasks()
  } catch (err) {
    taskReminders = { error: err instanceof Error ? err.message : String(err) }
  }

  let googleCalendar: Awaited<ReturnType<typeof runGoogleCalendarCron>> | { error: string }
  try {
    googleCalendar = await runGoogleCalendarCron()
  } catch (err) {
    googleCalendar = { error: err instanceof Error ? err.message : String(err) }
  }

  let calendly: Awaited<ReturnType<typeof runCalendlyCron>> | { error: string }
  try {
    calendly = await runCalendlyCron()
  } catch (err) {
    calendly = { error: err instanceof Error ? err.message : String(err) }
  }

  // Zoho CRM: queue (retries, credits), backfill, Watch channel renewal.
  let zoho: Awaited<ReturnType<typeof runZohoCron>> | { error: string }
  try {
    zoho = await runZohoCron()
  } catch (err) {
    zoho = { error: err instanceof Error ? err.message : String(err) }
  }

  // Real estate: listing ↔ lead alerts, viewing stage sync + post-visit question.
  let realEstate: { matches: Awaited<ReturnType<typeof processPropertyMatchJobs>>; viewings: Awaited<ReturnType<typeof processViewings>> } | { error: string }
  try {
    realEstate = { matches: await processPropertyMatchJobs(), viewings: await processViewings() }
  } catch (err) {
    realEstate = { error: err instanceof Error ? err.message : String(err) }
  }

  // Outgoing webhooks (public API): deliveries + retries with backoff.
  let webhooks: Awaited<ReturnType<typeof processWebhookDeliveries>> | { error: string }
  try {
    webhooks = await processWebhookDeliveries()
  } catch (err) {
    webhooks = { error: err instanceof Error ? err.message : String(err) }
  }

  // Platform webhooks (set in the admin panel): every workspace + platform event.
  let platformWebhooks: Awaited<ReturnType<typeof processPlatformWebhookDeliveries>> | { error: string }
  try {
    platformWebhooks = await processPlatformWebhookDeliveries()
  } catch (err) {
    platformWebhooks = { error: err instanceof Error ? err.message : String(err) }
  }

  // Billing: Culqi renewals, extra-credit months, account limits and expired credits.
  // Marian chats 30 days after their last message.
  const assistantChats = await prisma.assistant_chats
    .deleteMany({ where: { updated_at: { lt: retentionCutoff() } } })
    .then((r) => r.count, () => -1)

  // «Eliminar cuenta»: accounts (and their own businesses) whose 2 days are over.
  let accountDeletions: Awaited<ReturnType<typeof purgeDueAccounts>> | { error: string }
  try {
    accountDeletions = await purgeDueAccounts()
  } catch (err) {
    accountDeletions = { error: err instanceof Error ? err.message : String(err) }
  }

  let billing: Awaited<ReturnType<typeof runBillingCron>> | { error: string }
  try {
    billing = await runBillingCron()
  } catch (err) {
    billing = { error: err instanceof Error ? err.message : String(err) }
  }

  // WhatsApp catalog: product changes Meta hasn't taken yet (retries).
  let whatsappCatalog: Awaited<ReturnType<typeof syncAllCatalogs>> | { error: string }
  try {
    whatsappCatalog = await syncAllCatalogs()
  } catch (err) {
    whatsappCatalog = { error: err instanceof Error ? err.message : String(err) }
  }

  // Publicaciones: scheduled posts, Instagram videos still processing, weekly calendar.
  let social: Awaited<ReturnType<typeof runSocialCron>> | { error: string }
  try {
    social = await runSocialCron()
  } catch (err) {
    social = { error: err instanceof Error ? err.message : String(err) }
  }

  // Messenger broadcasts (marketing messages): scheduled ones and the rest of big sends.
  let messengerBroadcasts: Awaited<ReturnType<typeof runMessengerBroadcasts>> | { error: string }
  try {
    messengerBroadcasts = await runMessengerBroadcasts()
  } catch (err) {
    messengerBroadcasts = { error: err instanceof Error ? err.message : String(err) }
  }

  // Telegram broadcasts: scheduled ones and the rest of big sends (throttled per bot).
  let telegramBroadcasts: Awaited<ReturnType<typeof runTelegramBroadcasts>> | { error: string }
  try {
    telegramBroadcasts = await runTelegramBroadcasts()
  } catch (err) {
    telegramBroadcasts = { error: err instanceof Error ? err.message : String(err) }
  }

  // Online stores and Odoo: orders every 15 min, products every 6 h.
  let commerce: Awaited<ReturnType<typeof runCommerceCron>> | { error: string }
  try {
    commerce = await runCommerceCron()
  } catch (err) {
    commerce = { error: err instanceof Error ? err.message : String(err) }
  }

  // Snoozed conversations whose time is up come back to the inbox.
  let snoozes: number | { error: string }
  try {
    snoozes = await wakeDueSnoozes()
  } catch (err) {
    snoozes = { error: err instanceof Error ? err.message : String(err) }
  }

  // Quiet conversations the customer never answered close by themselves (businesses that turned it on).
  let autoClosed: number | { error: string }
  try {
    autoClosed = await closeInactiveConversations()
  } catch (err) {
    autoClosed = { error: err instanceof Error ? err.message : String(err) }
  }

  // The super admin's daily report by email (support@ by default), once a day from 6 pm Lima.
  let adminEmails: Awaited<ReturnType<typeof sendAdminDigest>> | { error: string }
  try {
    adminEmails = await sendAdminDigest()
  } catch (err) {
    adminEmails = { error: err instanceof Error ? err.message : String(err) }
  }

  return NextResponse.json({ processed, followups, scheduled, abandonedCarts, taskReminders, googleCalendar, calendly, zoho, realEstate, webhooks, platformWebhooks, billing, whatsappCatalog, social, messengerBroadcasts, telegramBroadcasts, commerce, snoozes, autoClosed, assistantChats, accountDeletions, adminEmails })
}
