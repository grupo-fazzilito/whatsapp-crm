import 'server-only'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { isUuid } from '@/lib/workspace/constants'
import { sendToContact } from '@/lib/messaging/conversations'
import { safeTimeZone } from '@/lib/ai/time'
import type { Workspace } from '@/lib/workspace/types'
import { buildBookingMessage, type BookingMessageKind } from './messages'
import { selectDueReminders, utcDate, type ReminderCandidate } from './reminders'
import { REMINDER_STEP, isLongReminder, reminderOffsetLabel, reminderSettings, type ReminderRule } from './reminder-settings'
import { afterViewingReminder } from '@/lib/real-estate/leads/visits'
import { sendBookingReminder } from './reminder-send'
import { ensureReminderTemplates } from './reminder-template'
import { sendVisitMessage } from './visit-send'

type WorkspaceLite = Pick<Workspace, 'id' | 'name' | 'industry' | 'locale' | 'timezone' | 'settings'>

export interface BookingBundle {
  id: string
  workspace_id: string
  contact_id: string | null
  booking_date: string
  booking_time: string
  status: string
  customer_name: string | null
  party_size: number | null
  feedback_sent: boolean | null
  followup_sent: boolean | null
  reminder_sent_minutes: number | null
  contact: { id: string; name: string | null } | null
  staff: { name: string | null } | null
  service: { name: string | null } | null
  workspace: WorkspaceLite | null
}

const BUNDLE_SELECT = {
  id: true,
  workspace_id: true,
  contact_id: true,
  booking_date: true,
  booking_time: true,
  status: true,
  customer_name: true,
  party_size: true,
  feedback_sent: true,
  followup_sent: true,
  reminder_sent_minutes: true,
  contacts: { select: { id: true, name: true } },
  staff: { select: { name: true } },
  services: { select: { name: true } },
  workspaces: { select: { id: true, name: true, industry: true, locale: true, timezone: true, settings: true } },
} as const

/** Prisma row (relations named after the tables) → the bundle shape. */
function toBundle(row: Record<string, unknown>): BookingBundle {
  const { contacts, staff, services, workspaces, ...rest } = row
  return { ...rest, contact: contacts ?? null, staff: staff ?? null, service: services ?? null, workspace: workspaces ?? null } as unknown as BookingBundle
}

/** Shared secret check for cron endpoints (open in dev when unset). */
export function cronGuard(request: Request): NextResponse | null {
  const expected = process.env.AUTOMATION_CRON_SECRET
  const supplied = request.headers.get('x-cron-secret') || new URL(request.url).searchParams.get('secret')
  if (!expected) {
    if (process.env.NODE_ENV === 'development') return null
    return NextResponse.json({ error: 'cron not configured' }, { status: 503 })
  }
  if (supplied !== expected) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return null
}

/** One booking of the workspace with what the customer messages need. */
export async function loadBookingBundle(workspaceId: string, bookingId: string): Promise<BookingBundle | null> {
  if (!isUuid(bookingId)) return null
  const data = await tenantDb(workspaceId).bookings.findFirst({ select: BUNDLE_SELECT, where: { id: bookingId } })
  return data ? toBundle(data) : null
}

export function bookingMessageText(kind: BookingMessageKind, b: BookingBundle, ws: WorkspaceLite, inTime?: string): string {
  return buildBookingMessage(kind, {
    locale: ws.locale === 'en' ? 'en' : 'es',
    industry: ws.industry,
    settings: ws.settings,
    businessName: ws.name,
    customerName: b.customer_name || b.contact?.name,
    staffName: b.staff?.name,
    serviceName: b.service?.name,
    date: b.booking_date,
    time: b.booking_time,
    partySize: b.party_size,
    inTime,
  })
}

export interface NotifyResult {
  ok: boolean
  messageId: string
  /** Delivery failed but dev mode pretends it worked. */
  simulated?: boolean
  error?: string
}

/**
 * Sends a booking message to the customer on their usual conversation.
 * Local dev usually has no live channel: failures are reported as
 * simulated successes there so the UI flow stays usable.
 */
export async function notifyBooking(
  kind: BookingMessageKind,
  b: BookingBundle,
  ws: WorkspaceLite,
  metadata?: Record<string, unknown>,
): Promise<NotifyResult> {
  if (!b.contact_id) return { ok: false, messageId: '', error: 'Booking has no contact' }
  // Post-visit messages go with a WhatsApp template once the 24-hour window closed.
  if (kind === 'feedback' || kind === 'followup') {
    const res = await sendVisitMessage(kind, { ...b, workspace: ws }, ws, bookingMessageText(kind, b, ws), { source: 'booking', kind, booking_id: b.id, ...metadata })
    if (res.ok) return { ok: true, messageId: res.messageId }
    return { ok: false, messageId: '', error: res.error }
  }
  const sent = await sendToContact({
    workspaceId: ws.id,
    contactId: b.contact_id,
    content: { type: 'text', text: bookingMessageText(kind, b, ws) },
    metadata: { source: 'booking', kind, booking_id: b.id, ...metadata },
  })
  if (sent.status !== 'failed') return { ok: true, messageId: sent.externalId ?? sent.messageId }
  if (process.env.NODE_ENV === 'development') {
    console.warn(`[bookings] dev send failure (${kind}, ${b.id}): ${sent.error}. Simulating success.`)
    return { ok: true, simulated: true, messageId: `sandbox-${Date.now()}`, error: sent.error }
  }
  return { ok: false, messageId: '', error: sent.error ?? 'send failed' }
}

/** Common body of the agent-triggered message routes. */
export async function notifyFromRequest(
  workspace: Workspace,
  bookingId: unknown,
  pick: (b: BookingBundle) => BookingMessageKind | null,
  after?: (b: BookingBundle) => Promise<void>,
): Promise<NextResponse> {
  if (typeof bookingId !== 'string' || !bookingId) {
    return NextResponse.json({ error: 'bookingId is required' }, { status: 400 })
  }
  const b = await loadBookingBundle(workspace.id, bookingId)
  if (!b) return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
  const kind = pick(b)
  if (!kind) return NextResponse.json({ success: true, skipped: true, status: b.status })
  const res = await notifyBooking(kind, b, workspace)
  if (!res.ok) return NextResponse.json({ error: `Send failed: ${res.error}` }, { status: 502 })
  if (after) await after(b)
  return NextResponse.json({ success: true, kind, status: b.status, message_id: res.messageId, simulated: !!res.simulated })
}

/**
 * Sends due reminders for every workspace (see reminder-send.ts). Each
 * booking is judged in its workspace's time zone. Returns how many were
 * sent / skipped.
 */
export async function processBookingReminders(now = new Date()): Promise<{ processed: number; skipped: number }> {
  // Platform cron over every workspace.
  // Local dates differ from UTC by at most ~14h: from a day before to three
  // days after the UTC date covers "the next 48h" in every zone.
  let data: Record<string, unknown>[]
  try {
    data = await prisma.bookings.findMany({
      select: BUNDLE_SELECT,
      where: {
        status: { in: ['confirmed', 'pending'] },
        booking_date: { gte: utcDate(now, -1), lte: utcDate(now, 3) },
        // The 30-minute reminder is the last one there can be.
        OR: [{ reminder_sent_minutes: null }, { reminder_sent_minutes: { gt: REMINDER_STEP } }],
      },
    })
  } catch (err) {
    throw new Error(`Failed to fetch bookings: ${err instanceof Error ? err.message : String(err)}`)
  }

  const rows = data.map(toBundle)
    .filter((b) => b.workspace)
    .map((b) => {
      const rules = reminderSettings(b.workspace!.settings).list
      return { ...b, rules, offsets: rules.map((r) => r.minutes), timeZone: safeTimeZone(b.workspace!.timezone) } satisfies ReminderCandidate & BookingBundle & { rules: ReminderRule[] }
    })

  let processed = 0
  let skipped = 0
  for (const due of selectDueReminders(rows, now)) {
    const b = due.booking
    const rule = b.rules.find((r) => r.minutes === due.minutes)!
    const lang = b.workspace!.locale === 'en' ? 'en' : 'es'
    const defaultText = isLongReminder(due.minutes)
      ? bookingMessageText('reminder_24h', b, b.workspace!)
      : bookingMessageText('reminder_soon', b, b.workspace!, reminderOffsetLabel(due.minutes, lang))
    const res = await sendBookingReminder(b, b.workspace!, rule, defaultText)
    // Tried once: the booking moves on either way, with the reason when it didn't go out.
    try {
      await tenantDb(b.workspace_id).bookings.updateMany({
        where: { id: b.id },
        data: { reminder_sent_minutes: due.minutes, reminder_error: res.ok ? null : res.reason },
      })
    } catch (upErr) {
      console.error(`[bookings] reminder flags update failed for ${b.id}:`, upErr instanceof Error ? upErr.message : upErr)
    }
    if (!res.ok) {
      skipped++
      continue
    }
    // Real-estate viewings: the property's map pin with the last reminder.
    if (b.workspace?.industry === 'real_estate') await afterViewingReminder(b.workspace_id, b.id, due.hoursUntil)
    processed++
  }
  // Businesses without their reminder template get it created and sent to Meta.
  await ensureReminderTemplates(now).catch((err) => console.error('[bookings] reminder templates failed:', err instanceof Error ? err.message : err))
  return { processed, skipped }
}

/**
 * Post-visit messages: feedback request ~1 day after a booking is marked
 * completed, check-in ~1 week after.
 */
export async function processBookingFollowUps(now = new Date()): Promise<{ feedbackSent: number; followUpSent: number; skipped: number }> {
  // Platform cron over every workspace. Query errors left the lists empty.
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000)

  const [feedbackRes, followRes] = await Promise.all([
    prisma.bookings
      .findMany({
        select: BUNDLE_SELECT,
        where: {
          status: 'completed',
          OR: [{ feedback_sent: null }, { feedback_sent: false }],
          updated_at: { gte: hoursAgo(28), lte: hoursAgo(20) },
        },
      })
      .catch(() => null),
    prisma.bookings
      .findMany({
        select: BUNDLE_SELECT,
        where: {
          status: 'completed',
          OR: [{ followup_sent: null }, { followup_sent: false }],
          updated_at: { gte: hoursAgo(8 * 24), lte: hoursAgo(6 * 24) },
        },
      })
      .catch(() => null),
  ])

  let feedbackSent = 0
  let followUpSent = 0
  let skipped = 0
  const run = async (rows: Record<string, unknown>[] | null, kind: 'feedback' | 'followup') => {
    for (const b of (rows ?? []).map(toBundle)) {
      if (!b.workspace || !b.contact_id) {
        skipped++
        continue
      }
      // Tried once: the flag moves on even when the send fails (e.g. WhatsApp's
      // 24-hour window closed), otherwise the cron retried every 5 minutes for
      // the whole window. It's set before sending so two cron runs can't both send.
      const flag = kind === 'feedback' ? { feedback_sent: true } : { followup_sent: true }
      const open = kind === 'feedback' ? { OR: [{ feedback_sent: null }, { feedback_sent: false }] } : { OR: [{ followup_sent: null }, { followup_sent: false }] }
      const claimed = await tenantDb(b.workspace_id)
        .bookings.updateMany({ where: { id: b.id, ...open }, data: flag })
        .then((r) => r.count > 0)
        .catch(() => false)
      if (!claimed) {
        skipped++
        continue
      }
      const res = await notifyBooking(kind, b, b.workspace)
      if (!res.ok) {
        console.error(`[bookings] ${kind} failed for ${b.id}:`, res.error)
        skipped++
        continue
      }
      if (kind === 'feedback') feedbackSent++
      else followUpSent++
    }
  }
  await run(feedbackRes, 'feedback')
  await run(followRes, 'followup')
  return { feedbackSent, followUpSent, skipped }
}
