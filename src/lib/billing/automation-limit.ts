import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { unlimitedAccounts } from './accounts'
import { FREE_ACTIVE_AUTOMATIONS } from './accounts-model'

// Free plan: at most FREE_ACTIVE_AUTOMATIONS active in total between
// automations, flows and comment rules. Paused ones don't count, and the
// ones already active stay on: the limit only stops turning on one more.

/** Error code the routes return (402) when the free plan's automations are used up. */
export const AUTOMATION_LIMIT = 'automation_limit'

export type AutomationKind = 'automation' | 'flow' | 'comment_rule'

/** Active automations, flows and comment rules of a business, leaving out `except` (the one being turned on). */
export async function activeAutomationCount(workspaceId: string, except?: { kind: AutomationKind; id: string }): Promise<number> {
  const not = (kind: AutomationKind) => (except?.kind === kind ? { id: { not: except.id } } : {})
  const [automations, flows, rules] = await Promise.all([
    prisma.automations.count({ where: { workspace_id: workspaceId, is_active: true, ...not('automation') } }),
    prisma.flows.count({ where: { workspace_id: workspaceId, status: 'active', ...not('flow') } }),
    prisma.comment_rules.count({ where: { workspace_id: workspaceId, enabled: true, ...not('comment_rule') } }),
  ])
  return automations + flows + rules
}

/** Whether one more automation (or this one, `item`) can be turned on. */
export async function canActivateAutomation(workspaceId: string, item?: { kind: AutomationKind; id: string }): Promise<boolean> {
  if (await unlimitedAccounts(workspaceId)) return true
  return (await activeAutomationCount(workspaceId, item)) < FREE_ACTIVE_AUTOMATIONS
}
