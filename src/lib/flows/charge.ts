// Credits of a flow: 1 credit (automation_message) each time a customer goes
// through it, charged with the run's first message whatever its length.
// The ledger row carries the run id in its note, so later messages of the
// same run (and the booking picker it opens) see it is already paid.

const noteOf = (runId: string) => `flow_run:${runId}`

/** True when this run already paid its credit. Without a run id every message is charged. */
export async function flowRunCharged(workspaceId: string, runId: string | null | undefined): Promise<boolean> {
  if (!runId) return false
  const { tenantDb } = await import('@/lib/db/tenant')
  const row = await tenantDb(workspaceId)
    .credit_ledger.findFirst({ select: { id: true }, where: { workspace_id: workspaceId, action: 'automation_message', note: noteOf(runId) } })
    .catch(() => null)
  return !!row
}

/** Charge the run's credit (call after its first message went out). */
export async function chargeFlowRun(workspaceId: string, runId: string | null | undefined, conversationId: string): Promise<void> {
  const { spend } = await import('@/lib/billing/credits')
  await spend(workspaceId, 'automation_message', { conversationId, note: runId ? noteOf(runId) : null })
}
