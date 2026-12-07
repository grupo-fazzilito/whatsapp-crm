import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import type { Automation } from '@/types'
import { runAutomationNow } from './engine'
import { latestConversationId } from './events'
import { dueSlot, normalizeSchedule, scheduleTagId, scheduleTimeZone } from './schedule'

/**
 * Most contacts one scheduled run acts on. Each one can send a message
 * (1 credit) and the cron runs every 5 minutes, so a run stays bounded;
 * contacts past the cap are skipped for that slot (oldest contacts first,
 * so the order is stable).
 */
export const MAX_SCHEDULED_CONTACTS = 200

/** Most scheduled automations started per cron run (the rest wait for the next run). */
const MAX_DUE_PER_RUN = 50

type WsAutomation = Automation & { workspace_id: string }

/**
 * «Programada» automations: runs every active time_based automation whose
 * slot is due (see schedule.ts) in its workspace time zone. The slot is
 * claimed first with a conditional UPDATE on automations.schedule_last_slot,
 * so overlapping cron runs never run it twice. Never throws.
 */
export async function processScheduledAutomations(now: Date = new Date()): Promise<{ ran: number; contacts: number }> {
  let ran = 0
  let contacts = 0
  // Platform task: every workspace's scheduled automations.
  const rows = await prisma.automations
    .findMany({
      where: { trigger_type: 'time_based', is_active: true },
      select: {
        id: true,
        workspace_id: true,
        trigger_config: true,
        schedule_last_slot: true,
        created_at: true,
        workspaces: { select: { timezone: true } },
      },
    })
    .catch((err) => {
      console.error('[automations] scheduled lookup failed:', err instanceof Error ? err.message : err)
      return []
    })

  for (const row of rows) {
    if (ran >= MAX_DUE_PER_RUN) break
    const schedule = normalizeSchedule(row.trigger_config)
    if (!schedule) continue
    const slot = dueSlot(schedule, now, scheduleTimeZone(row.workspaces?.timezone), new Date(row.created_at))
    if (!slot || slot.key === row.schedule_last_slot) continue

    const claim = await prisma.automations
      .updateMany({
        where: {
          id: row.id,
          is_active: true,
          OR: [{ schedule_last_slot: null }, { schedule_last_slot: { not: slot.key } }],
        },
        data: { schedule_last_slot: slot.key },
      })
      .catch(() => null)
    if (!claim?.count) continue
    ran++

    try {
      contacts += await runScheduled(row.id, row.workspace_id, slot.key)
    } catch (err) {
      console.error('[automations] scheduled run failed:', row.id, err instanceof Error ? err.message : err)
    }
  }
  return { ran, contacts }
}

async function runScheduled(automationId: string, workspaceId: string, slotKey: string): Promise<number> {
  const db = tenantDb(workspaceId)
  const automation = (await db.automations.findFirst({ where: { id: automationId } })) as unknown as WsAutomation | null
  if (!automation) return 0
  const tagId = scheduleTagId(automation.trigger_config)

  if (!tagId) {
    // A business action with no contact (webhook, deal…).
    await runAutomationNow(automation, { workspaceId, triggerType: 'time_based', contactId: null, context: { scheduled_slot: slotKey } })
    return 0
  }

  const targets = await db.contact_tags.findMany({
    select: { contact_id: true },
    where: { tag_id: tagId },
    orderBy: { created_at: 'asc' },
    take: MAX_SCHEDULED_CONTACTS + 1,
  })
  if (targets.length > MAX_SCHEDULED_CONTACTS) {
    console.warn(`[automations] scheduled ${automationId}: more than ${MAX_SCHEDULED_CONTACTS} contacts with the tag; the rest are skipped`)
  }
  let n = 0
  for (const { contact_id: contactId } of targets.slice(0, MAX_SCHEDULED_CONTACTS)) {
    const conversationId = await latestConversationId(workspaceId, contactId)
    await runAutomationNow(automation, {
      workspaceId,
      triggerType: 'time_based',
      contactId,
      context: { scheduled_slot: slotKey, ...(conversationId ? { conversation_id: conversationId } : {}) },
    }).catch((err) => console.error('[automations] scheduled contact failed:', contactId, err instanceof Error ? err.message : err))
    n++
  }
  return n
}
