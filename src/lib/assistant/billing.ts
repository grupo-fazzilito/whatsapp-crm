import 'server-only'
import { canSpend, spend } from '@/lib/billing/credits'
import { hasActiveSubscription } from '@/lib/billing/subscriptions'

// Marian's price: free with any paid plan (special plans included); on the
// free plan each question costs the `assistant` action (1 credit by default),
// however many tools she uses to answer it.

export async function assistantMayAsk(workspaceId: string): Promise<{ ok: true; free: boolean } | { ok: false }> {
  if (await hasActiveSubscription(workspaceId)) return { ok: true, free: true }
  return (await canSpend(workspaceId, 'assistant')) ? { ok: true, free: false } : { ok: false }
}

export async function chargeAssistantQuestion(workspaceId: string, free: boolean): Promise<void> {
  if (!free) await spend(workspaceId, 'assistant')
}
