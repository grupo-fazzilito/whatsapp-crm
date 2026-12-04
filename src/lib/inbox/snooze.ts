import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { tenantDb, type TenantDb } from '@/lib/db/tenant'
import { contactNameOf, notify, recordEvent } from './server'
import { notificationText } from './texts'

// Snooze: a conversation leaves the inbox views until a moment, or until the
// customer writes again. The cron wakes due ones and tells whoever attends
// them (or whoever snoozed them, when nobody is assigned).

/** At most this far ahead (keeps a typo from hiding a chat for years). */
export const MAX_SNOOZE_MS = 90 * 24 * 3600_000

export type SnoozeResult = { ok: true; snoozed_until: string | null } | { ok: false; error: 'not_found' | 'invalid_time' }

/** Snoozes until `until`, or wakes now with null. */
export async function snoozeConversation(db: TenantDb, workspaceId: string, conversationId: string, userId: string, until: Date | null, now = new Date()): Promise<SnoozeResult> {
  if (until && (Number.isNaN(until.getTime()) || until.getTime() <= now.getTime() || until.getTime() - now.getTime() > MAX_SNOOZE_MS)) {
    return { ok: false, error: 'invalid_time' }
  }
  const conv = await db.conversations.findFirst({ where: { id: conversationId }, select: { id: true, snoozed_until: true } })
  if (!conv) return { ok: false, error: 'not_found' }
  if (!until && !conv.snoozed_until) return { ok: true, snoozed_until: null }
  await db.conversations.updateMany({
    where: { id: conversationId },
    data: { snoozed_until: until, snoozed_by: until ? userId : null, updated_at: now },
  })
  await recordEvent({
    workspaceId,
    conversationId,
    type: until ? 'snoozed' : 'unsnoozed',
    fromUser: userId,
    data: until ? { until: until.toISOString() } : { by: 'member' },
  })
  return { ok: true, snoozed_until: until ? until.toISOString() : null }
}

/** The customer wrote: a snoozed conversation comes back at once. */
export async function wakeOnCustomerMessage(workspaceId: string, conversationId: string): Promise<void> {
  const db = tenantDb(workspaceId)
  const woke = await db.conversations.updateMany({
    where: { id: conversationId, snoozed_until: { not: null } },
    data: { snoozed_until: null, snoozed_by: null },
  })
  if (woke.count) await recordEvent({ workspaceId, conversationId, type: 'unsnoozed', data: { by: 'customer' } })
}

/** Cron: wakes every conversation whose snooze is over and tells its person. → how many woke. */
export async function wakeDueSnoozes(now = new Date(), limit = 500): Promise<number> {
  const due = await prisma.conversations.findMany({
    where: { snoozed_until: { lte: now } },
    select: { id: true, workspace_id: true, assigned_agent_id: true, snoozed_by: true, workspaces: { select: { locale: true } } },
    take: limit,
  })
  let woke = 0
  for (const c of due) {
    // Conditional: a person may have woken it meanwhile.
    const res = await prisma.conversations.updateMany({
      where: { id: c.id, snoozed_until: { lte: now } },
      data: { snoozed_until: null, snoozed_by: null, updated_at: now },
    })
    if (!res.count) continue
    woke++
    await recordEvent({ workspaceId: c.workspace_id, conversationId: c.id, type: 'unsnoozed', data: { by: 'time' } })
    const to = c.assigned_agent_id ?? c.snoozed_by
    if (to) {
      const contact = (await contactNameOf(c.id)) ?? notificationText(c.workspaces?.locale, 'customer')
      await notify([
        { workspaceId: c.workspace_id, userId: to, type: 'system', title: notificationText(c.workspaces?.locale, 'snoozeOver'), body: contact, conversationId: c.id },
      ])
    }
  }
  return woke
}
