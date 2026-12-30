import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { normalizeRaw } from '@/lib/db/compat'
import { getBillingSettings } from './settings'
import { hasActiveSubscription } from './subscriptions'
import { freePeriod } from './free-period'

// Free credits renew every month on the business's anniversary (the day it
// was created): what was left of the previous month expires and the balance
// gets the configured amount again, without adding up. Only businesses
// without a paid plan; not those the admin flagged for channel abuse or that
// are waiting to be deleted. The signup gift (database trigger) is the first
// month's.

const NOTE = 'free monthly credits'

/** Grants this month's free credits to every free business that has not had them. Returns how many got them. */
export async function renewFreeCredits(now = new Date()): Promise<number> {
  const amount = (await getBillingSettings()).welcome_credits
  if (amount <= 0) return 0
  // Free businesses whose last free credits are almost a month old (or that never had any).
  const rows = normalizeRaw(
    await prisma.$queryRaw<{ id: string; created_at: Date; last: Date | null }[]>`
      SELECT w.id, w.created_at,
             (SELECT MAX(l.created_at) FROM public.credit_lots l WHERE l.workspace_id = w.id AND l.source = 'welcome') AS last
      FROM public.workspaces w
      WHERE w.created_at IS NOT NULL
        AND w.abuse_notice_at IS NULL
        AND w.deletion_pending_until IS NULL
        AND (w.paid_until IS NULL OR w.paid_until <= ${now})
        AND NOT EXISTS (
          SELECT 1 FROM public.token_subscriptions s
          WHERE s.workspace_id = w.id AND s.status IN ('active', 'trialing', 'past_due')
            AND (s.current_period_end IS NULL OR s.current_period_end > ${now}::timestamptz - INTERVAL '3 days'))
        AND NOT EXISTS (
          SELECT 1 FROM public.credit_lots l
          WHERE l.workspace_id = w.id AND l.source = 'welcome' AND l.created_at > ${now}::timestamptz - INTERVAL '27 days')`,
  )
  let renewed = 0
  for (const r of rows) {
    const period = freePeriod(new Date(r.created_at), now)
    if (r.last && new Date(r.last).getTime() >= period.start.getTime()) continue
    try {
      if (await hasActiveSubscription(r.id, now)) continue
      if (await grantMonth(r.id, amount, period)) renewed++
    } catch (err) {
      console.error('[billing] free credits failed:', r.id, err instanceof Error ? err.message : err)
    }
  }
  return renewed
}

async function grantMonth(workspaceId: string, amount: number, period: { start: Date; end: Date }): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // One renewal per business and month, even with two crons at once.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`free-credits:${workspaceId}`}))::text AS l`
    const already = await tx.credit_lots.count({ where: { workspace_id: workspaceId, source: 'welcome', created_at: { gte: period.start } } })
    if (already) return false
    await tx.$executeRaw`UPDATE public.credit_lots SET expires_at = NOW() WHERE workspace_id = ${workspaceId}::uuid AND source = 'welcome' AND credits_remaining > 0`
    await tx.$queryRaw`SELECT public.expire_credit_lots()::text AS n`
    await tx.$queryRaw`SELECT public.grant_credits(${workspaceId}::uuid, ${amount}::int, 'welcome', ${period.end}::timestamptz, ${NOTE}::text)::text AS lot`
    return true
  })
}
