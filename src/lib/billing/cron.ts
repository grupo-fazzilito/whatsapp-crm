import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { normalizeRaw } from '@/lib/db/compat'
import { closeStaleOverage } from './overage'
import { enforceAccountLimits } from './accounts'
import { renewCulqiSubscriptions } from './culqi-subscriptions'
import { renewManualSubscriptions } from './manual-plans'
import { runSunatReceipts } from './sunat/receipts'
import { reconcilePurchases } from './ve-purchases'
import { renewFreeCredits } from './free-monthly'

/**
 * Billing work of the platform cron: close extra-credit months nobody closed,
 * renew the Culqi plans whose month ended (plan + extra credits in one
 * charge), credit Venezuela's Mispidi purchases a webhook missed, issue or
 * retry their SUNAT receipts, enforce the free plan's one
 * account per service, renew the free plan's monthly credits, and expire old credit lots. Each part fails on its own without stopping the rest.
 */
export async function runBillingCron(): Promise<{ expiredLots: number }> {
  try {
    await closeStaleOverage()
  } catch (err) {
    console.error('[billing] overage cron failed:', err instanceof Error ? err.message : err)
  }
  try {
    await renewCulqiSubscriptions()
  } catch (err) {
    console.error('[billing] culqi renewals failed:', err instanceof Error ? err.message : err)
  }
  try {
    await renewManualSubscriptions()
  } catch (err) {
    console.error('[billing] transfer-paid renewals failed:', err instanceof Error ? err.message : err)
  }
  try {
    await reconcilePurchases()
  } catch (err) {
    console.error('[billing] mispidi purchases failed:', err instanceof Error ? err.message : err)
  }
  try {
    await runSunatReceipts()
  } catch (err) {
    console.error('[billing] sunat receipts failed:', err instanceof Error ? err.message : err)
  }
  try {
    await enforceAccountLimits()
  } catch (err) {
    console.error('[billing] account limits failed:', err instanceof Error ? err.message : err)
  }
  try {
    await renewFreeCredits()
  } catch (err) {
    console.error('[billing] free credits failed:', err instanceof Error ? err.message : err)
  }
  let expired: number | null = null
  try {
    const [row] = normalizeRaw(await prisma.$queryRaw<{ v: number | null }[]>`SELECT public.expire_credit_lots() AS v`)
    expired = row?.v ?? null
  } catch (err) {
    console.error('[billing] expire_credit_lots failed:', err instanceof Error ? err.message : err)
  }
  return { expiredLots: Number(expired ?? 0) }
}
