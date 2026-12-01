import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { overageUsage } from './overage'
import { planState, type PlanState } from './subscription-status'

export interface AdminSubscriptionRow {
  workspace_id: string
  name: string
  owner_email: string | null
  joined_at: string
  state: PlanState
  /** The subscription row's own status (active, past_due, canceled…), null if never subscribed. */
  status: string | null
  started_at: string | null
  /** Next charge (or the end of the plan for one canceling). */
  period_end: string | null
  price_cents: number
  /** Extra credits used this month (charged with the renewal), and pending ones from before. */
  overage_cents: number
  /** What the next charge should be: plan + extra (only the extra for a plan that ends). */
  next_charge_cents: number
  currency: string
  card_label: string | null
  last_error: string | null
  cancel_requested_at: string | null
  ended_at: string | null
  end_reason: string | null
}

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null)

/** Every business with its plan, for the admin panel (superadmin only). */
export async function adminSubscriptions(): Promise<AdminSubscriptionRow[]> {
  const [workspaces, subs, owners, pending] = await Promise.all([
    prisma.workspaces.findMany({ select: { id: true, name: true, created_at: true }, orderBy: { created_at: 'desc' }, take: 5000 }),
    prisma.token_subscriptions.findMany(),
    prisma.workspace_members.findMany({ where: { role: 'owner' }, select: { workspace_id: true, user_id: true }, orderBy: { created_at: 'asc' } }),
    prisma.subscription_overage_periods.findMany({ where: { invoice_id: null, amount_cents: { gt: 0 } }, select: { workspace_id: true, amount_cents: true } }),
  ])
  const ownerOf = new Map<string, string>()
  for (const o of owners) if (!ownerOf.has(o.workspace_id)) ownerOf.set(o.workspace_id, o.user_id)
  const profiles = await prisma.profiles.findMany({ where: { user_id: { in: [...new Set(ownerOf.values())] } }, select: { user_id: true, email: true } })
  const emailOf = new Map(profiles.map((p) => [p.user_id, p.email]))
  const subOf = new Map(subs.map((s) => [s.workspace_id, s]))
  const pendingOf = new Map<string, number>()
  for (const p of pending) pendingOf.set(p.workspace_id, (pendingOf.get(p.workspace_id) ?? 0) + p.amount_cents)

  // The extra credits of the month, only for live plans (a handful of queries each).
  const live = subs.filter((s) => planState(s) !== 'free')
  const usage = new Map<string, number>()
  await Promise.all(
    live.map(async (s) => {
      const u = await overageUsage(s.workspace_id).catch(() => null)
      usage.set(s.workspace_id, u?.cents ?? 0)
    }),
  )

  return workspaces.map((w) => {
    const s = subOf.get(w.id)
    const state = planState(s)
    const overage = state === 'free' ? 0 : (usage.get(w.id) ?? 0) + (pendingOf.get(w.id) ?? 0)
    const plan = state === 'subscribed' || state === 'past_due' ? (s?.price_cents ?? 0) : 0
    const owner = ownerOf.get(w.id)
    return {
      workspace_id: w.id,
      name: w.name,
      owner_email: owner ? (emailOf.get(owner) ?? null) : null,
      joined_at: iso(w.created_at)!,
      state,
      status: s?.status ?? null,
      started_at: iso(s?.started_at ?? s?.created_at),
      period_end: iso(s?.current_period_end),
      price_cents: s?.price_cents ?? 0,
      overage_cents: overage,
      next_charge_cents: state === 'free' ? 0 : plan + overage,
      currency: s?.currency ?? 'PEN',
      card_label: s?.card_label ?? null,
      last_error: s?.last_error ?? null,
      cancel_requested_at: iso(s?.cancel_requested_at),
      ended_at: iso(s?.ended_at),
      end_reason: s?.end_reason ?? null,
    }
  })
}
