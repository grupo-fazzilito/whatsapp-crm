// AI credits: what each action costs and the rules, edited in the admin
// panel (platform_settings 'billing'). Credits come with the monthly plan
// (Peru, Culqi) and the welcome gift. Pure — safe in tests and on the client.
import { DEFAULT_SUBSCRIPTION, normalizeSubscription, type SubscriptionPricing } from './subscription-pricing'
import { DEFAULT_VENEZUELA, normalizeVenezuela, type VenezuelaPricing } from './credit-packs'

/**
 * Billable actions and what each one costs in credits. Only AI work is
 * charged: 'comment_reply' is a comment answered by the AI (a rule's fixed
 * reply is free); 'automation_message' (flows, automations) and 'reminder'
 * stay at 0 and are kept only so an admin could price them. 'transcription'
 * is per started minute of audio and 'vision' per image or PDF page.
 */
export const BILLABLE_ACTIONS = ['reply', 'followup', 'summary', 'suggest', 'transcription', 'vision', 'comment_reply', 'reminder', 'playground', 'social_caption', 'crm_action', 'call_minute', 'mcp_reply', 'api_reply', 'automation_message', 'assistant'] as const
export type BillableAction = (typeof BILLABLE_ACTIONS)[number]

/** Actions where the AI did the work (reports: "credits used by the AI"). */
export const AI_ACTIONS: readonly BillableAction[] = BILLABLE_ACTIONS.filter((a) => a !== 'reminder' && a !== 'automation_message')

export interface BillingSettings {
  /** Months until credits expire. */
  expiry_months: number
  /** Credits given to every new workspace. */
  welcome_credits: number
  /** Notify admins when the balance drops to this many credits. */
  low_credit_threshold: number
  /** Credits per action, in steps of 0.1 (fractions add up per workspace and are charged whole). */
  action_costs: Record<BillableAction, number>
  /** false = meter only, never pause the AI (e.g. while testing). */
  enforce: boolean
  /** The monthly plan (Peru, Culqi, soles): how credits are sold. */
  subscription: SubscriptionPricing
  /** Assisted setup over Google Meet, one-time, in soles with IGV (0 = don't show a price). */
  setup_help_price: number
  /** Venezuela: prepaid credits with Mispidi (US$ per 1,000 and the paid-plan days they add). */
  venezuela: VenezuelaPricing
}

export const DEFAULT_BILLING: BillingSettings = {
  expiry_months: 6,
  welcome_credits: 100,
  low_credit_threshold: 50,
  action_costs: { reply: 1, followup: 1, summary: 1, suggest: 1, transcription: 2, vision: 2, comment_reply: 1, reminder: 0, playground: 1, social_caption: 1, crm_action: 1, call_minute: 50, mcp_reply: 1, api_reply: 1, automation_message: 0, assistant: 1 },
  enforce: true,
  subscription: DEFAULT_SUBSCRIPTION,
  setup_help_price: 250,
  venezuela: DEFAULT_VENEZUELA,
}

const num = (v: unknown, min: number, max: number, fallback: number, int = false): number => {
  const n = typeof v === 'string' ? Number(v) : v
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) return fallback
  return int ? Math.round(n) : n
}

/** Action costs go in steps of 0.1 credit. */
export const roundCost = (n: number): number => Math.round(n * 10) / 10

/** Merge stored values over the defaults, dropping anything out of range (and fields no longer used). */
export function normalizeBilling(stored: Partial<BillingSettings> | null | undefined): BillingSettings {
  const s = stored ?? {}
  const costs = { ...DEFAULT_BILLING.action_costs }
  for (const a of BILLABLE_ACTIONS) costs[a] = roundCost(num(s.action_costs?.[a], 0, 1000, DEFAULT_BILLING.action_costs[a]))
  return {
    expiry_months: num(s.expiry_months, 1, 60, DEFAULT_BILLING.expiry_months, true),
    welcome_credits: num(s.welcome_credits, 0, 1_000_000, DEFAULT_BILLING.welcome_credits, true),
    low_credit_threshold: num(s.low_credit_threshold, 0, 1_000_000, DEFAULT_BILLING.low_credit_threshold, true),
    action_costs: costs,
    enforce: s.enforce !== false,
    subscription: normalizeSubscription(s.subscription),
    setup_help_price: Math.round(num(s.setup_help_price, 0, 100_000, DEFAULT_BILLING.setup_help_price) * 100) / 100,
    venezuela: normalizeVenezuela(s.venezuela),
  }
}

export function actionCost(action: BillableAction, settings: BillingSettings): number {
  return settings.action_costs[action] ?? 1
}
