import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { listSpecialPlans } from './special-plan-store'
import type { SpecialPlan } from './special-plans'

// The admin panel's view of the plans: how many businesses are on each one
// (free, standard, every special plan) and the clients of the special plans.

const ACTIVE = new Set(['active', 'trialing', 'past_due'])

export interface PlanClient {
  workspace_id: string
  name: string
  owner_email: string | null
  /** The special plan assigned (it is on it, subscribes to it or moves to it at the renewal). */
  assigned_plan_id: string | null
  /** The special plan the current month is billed with. */
  billed_plan_id: string | null
  /** 'card' | 'manual' while a plan runs, else null. */
  provider: string | null
  status: string | null
  period_end: string | null
  card_label: string | null
  last_error: string | null
}

export interface PlanDue {
  id: string
  workspace_id: string
  plan_name: string
  period_start: string
  period_end: string
  credits: number
  plan_cents: number
  overage_credits: number
  overage_cents: number
  paid_at: string | null
}

export interface PlansOverview {
  plans: (SpecialPlan & { clients: number })[]
  counts: { free: number; standard: number; special: Record<string, number> }
  clients: PlanClient[]
  dues: PlanDue[]
  /** Every business, to pick one when assigning a plan. */
  businesses: { workspace_id: string; name: string; owner_email: string | null }[]
}

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null)

export async function plansOverview(): Promise<PlansOverview> {
  const [plans, workspaces, subs, owners, dues] = await Promise.all([
    listSpecialPlans(),
    prisma.workspaces.findMany({ select: { id: true, name: true, special_plan_id: true }, orderBy: { created_at: 'desc' }, take: 10000 }),
    prisma.token_subscriptions.findMany({ select: { workspace_id: true, status: true, provider: true, special_plan_id: true, current_period_end: true, card_label: true, last_error: true } }),
    prisma.workspace_members.findMany({ where: { role: 'owner' }, select: { workspace_id: true, user_id: true }, orderBy: { created_at: 'asc' } }),
    prisma.special_plan_dues.findMany({ orderBy: { period_start: 'desc' }, take: 2000 }),
  ])
  const ownerOf = new Map<string, string>()
  for (const o of owners) if (!ownerOf.has(o.workspace_id)) ownerOf.set(o.workspace_id, o.user_id)
  const users = await prisma.users.findMany({ where: { id: { in: [...new Set(ownerOf.values())] } }, select: { id: true, email: true } })
  const emailOf = new Map(users.map((u) => [u.id, u.email]))
  const subOf = new Map(subs.map((s) => [s.workspace_id, s]))
  const email = (ws: string) => {
    const o = ownerOf.get(ws)
    return o ? (emailOf.get(o) ?? null) : null
  }

  const counts = { free: 0, standard: 0, special: {} as Record<string, number> }
  const clients: PlanClient[] = []
  for (const w of workspaces) {
    const s = subOf.get(w.id)
    const running = !!s && ACTIVE.has(s.status)
    if (!running) counts.free += 1
    else if (s!.special_plan_id) counts.special[s!.special_plan_id] = (counts.special[s!.special_plan_id] ?? 0) + 1
    else counts.standard += 1
    const billed = running ? (s!.special_plan_id ?? null) : null
    if (!w.special_plan_id && !billed) continue
    clients.push({
      workspace_id: w.id,
      name: w.name,
      owner_email: email(w.id),
      assigned_plan_id: w.special_plan_id,
      billed_plan_id: billed,
      provider: running ? s!.provider : null,
      status: s?.status ?? null,
      period_end: running ? iso(s!.current_period_end) : null,
      card_label: running ? s!.card_label : null,
      last_error: running ? s!.last_error : null,
    })
  }

  return {
    plans: plans.map((p) => ({ ...p, clients: clients.filter((c) => c.assigned_plan_id === p.id || c.billed_plan_id === p.id).length })),
    counts,
    clients,
    dues: dues.map((d) => ({
      id: d.id,
      workspace_id: d.workspace_id,
      plan_name: d.plan_name,
      period_start: iso(d.period_start)!,
      period_end: iso(d.period_end)!,
      credits: d.credits,
      plan_cents: d.plan_cents,
      overage_credits: d.overage_credits,
      overage_cents: d.overage_cents,
      paid_at: iso(d.paid_at),
    })),
    businesses: workspaces.map((w) => ({ workspace_id: w.id, name: w.name, owner_email: email(w.id) })),
  }
}
