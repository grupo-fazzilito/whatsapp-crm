import 'server-only'
import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/db/prisma'
import { getBillingSettings } from './settings'
import type { BillingSettings } from './pricing'
import { mergeCosts, planFromRow, specialPricing, type SpecialPlan, type SpecialPlanInput } from './special-plans'
import type { SubscriptionPricing } from './subscription-pricing'

// Reading and saving special plans, and what each business is billed with.

const ACTIVE = new Set(['active', 'trialing', 'past_due'])

export function newLinkToken(): string {
  return randomBytes(18).toString('base64url')
}

export async function listSpecialPlans(): Promise<SpecialPlan[]> {
  const rows = await prisma.special_plans.findMany({ orderBy: { created_at: 'asc' } })
  return rows.map(planFromRow)
}

export async function getSpecialPlan(id: string | null | undefined): Promise<SpecialPlan | null> {
  if (!id) return null
  const row = await prisma.special_plans.findUnique({ where: { id } })
  return row ? planFromRow(row) : null
}

/** The plan behind a hidden link (only active plans charged by card). */
export async function planByLink(token: unknown): Promise<SpecialPlan | null> {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const row = await prisma.special_plans.findUnique({ where: { link_token: token } })
  if (!row || !row.is_active || row.payment !== 'card') return null
  return planFromRow(row)
}

export async function createSpecialPlan(input: SpecialPlanInput): Promise<SpecialPlan> {
  const row = await prisma.special_plans.create({ data: { ...input, action_costs: input.action_costs, link_token: newLinkToken() } })
  return planFromRow(row)
}

/** Changes apply to each client from its next month (the current one keeps what it paid). */
export async function updateSpecialPlan(id: string, input: SpecialPlanInput): Promise<SpecialPlan | null> {
  const done = await prisma.special_plans.updateMany({ where: { id }, data: { ...input, action_costs: input.action_costs, updated_at: new Date() } })
  return done.count ? getSpecialPlan(id) : null
}

/** A new hidden link: the old one stops working. */
export async function regenerateLink(id: string): Promise<SpecialPlan | null> {
  const done = await prisma.special_plans.updateMany({ where: { id }, data: { link_token: newLinkToken(), updated_at: new Date() } })
  return done.count ? getSpecialPlan(id) : null
}

/** The special plan the current month is billed with (null: standard plan or no plan). */
export async function billedSpecialPlan(workspaceId: string): Promise<SpecialPlan | null> {
  const sub = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId }, select: { status: true, special_plans: true } })
  if (!sub || !ACTIVE.has(sub.status) || !sub.special_plans) return null
  return planFromRow(sub.special_plans)
}

/** The special plan assigned to the business (it subscribes to it, or moves to it at its renewal). */
export async function assignedSpecialPlan(workspaceId: string): Promise<SpecialPlan | null> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { special_plans: true } })
  return ws?.special_plans ? planFromRow(ws.special_plans) : null
}

/**
 * The platform's billing settings as they apply to this business: a special
 * plan brings its own cost per action and its own prices for extra credits.
 */
export async function workspaceBillingSettings(workspaceId: string): Promise<BillingSettings> {
  const [settings, plan] = await Promise.all([getBillingSettings(), billedSpecialPlan(workspaceId).catch(() => null)])
  if (!plan) return settings
  return { ...settings, action_costs: mergeCosts(settings.action_costs, plan.action_costs), subscription: specialPricing(plan) }
}

/** Prices of the plan this business is billed with (the standard plan unless it has a special one). */
export async function workspacePricing(workspaceId: string): Promise<SubscriptionPricing> {
  return (await workspaceBillingSettings(workspaceId)).subscription
}
