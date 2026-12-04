import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { recordEvent } from './server'
import { autoCloseHoursOf, autoCloseReason } from './auto-close-rules'

const BATCH = 500

/**
 * Cron: resolves the conversations of every business that turned
 * auto-close on, once they've been quiet for its hours after the business
 * spoke last. Returns how many were closed.
 */
export async function closeInactiveConversations(now = new Date()): Promise<number> {
  const workspaces = await prisma.workspaces.findMany({
    where: { settings: { path: ['inbox', 'auto_close', 'hours'], gt: 0 } },
    select: { id: true, locale: true, settings: true },
  })
  let closed = 0
  for (const ws of workspaces) {
    const hours = autoCloseHoursOf(ws.settings)
    if (!hours) continue
    closed += await closeInactiveIn(ws.id, hours, autoCloseReason(ws.locale), now)
  }
  return closed
}

/** Closes one business's quiet conversations (customer didn't answer for `hours`). */
export async function closeInactiveIn(workspaceId: string, hours: number, reason: string, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - hours * 3600_000)
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE public.conversations SET
      status = 'closed', resolved_at = ${now}, resolved_by = NULL, close_reason = ${reason},
      needs_human_since = NULL, updated_at = ${now}
    WHERE id IN (
      SELECT id FROM public.conversations
      WHERE workspace_id = ${workspaceId}::uuid
        AND status IN ('open', 'pending')
        AND snoozed_until IS NULL
        AND last_message_at IS NOT NULL
        AND last_message_at < ${cutoff}
        AND (last_customer_message_at IS NULL OR last_customer_message_at < last_message_at)
      LIMIT ${BATCH}
    )
    RETURNING id`
  for (const r of rows) {
    await recordEvent({ workspaceId, conversationId: r.id, type: 'resolved', note: reason, data: { reason, auto: true, hours } })
  }
  return rows.length
}
