import { tenantDb } from '@/lib/db/tenant'

// ------------------------------------------------------------
// Events that start automations outside the inbound-message path:
//   conversation_assigned — a conversation gets a (new) assignee
//   tag_added             — a tag is added to a contact or a conversation
//
// Every writer of conversations.assigned_agent_id / contact_tags /
// conversation_tags calls these after its write. They never throw and the
// automations run in the background (like ingest), so callers don't wait.
//
// `chain`: ids of the automations whose actions caused the event. The
// engine skips those automations and stops after a few hops, so an
// automation that adds the tag that triggers it can't loop.
// ------------------------------------------------------------

type Dispatch = (typeof import('./engine'))['runAutomationsForTrigger']

/** The engine, loaded lazily: it imports the inbox helpers that call us. */
async function dispatch(...args: Parameters<Dispatch>): Promise<void> {
  const { runAutomationsForTrigger } = await import('./engine')
  await runAutomationsForTrigger(...args)
}

/** The contact's most recent conversation (automations act on it). */
export async function latestConversationId(workspaceId: string, contactId: string): Promise<string | null> {
  const row = await tenantDb(workspaceId)
    .conversations.findFirst({
      select: { id: true },
      where: { contact_id: contactId },
      orderBy: [{ last_message_at: { sort: 'desc', nulls: 'last' } }, { created_at: 'desc' }],
    })
    .catch(() => null)
  return row?.id ?? null
}

export interface AssignedEvent {
  workspaceId: string
  conversationId: string
  /** The new assignee (null / undefined = unassigned: nothing fires). */
  agentId: string | null | undefined
  /** The assignee before the write; same as agentId = nothing fires. */
  previousAgentId?: string | null
  contactId?: string | null
  chain?: string[]
}

/** Fires conversation_assigned when the conversation got a different assignee. */
export function emitConversationAssigned(e: AssignedEvent): Promise<void> {
  return (async () => {
    if (!e.agentId || e.agentId === e.previousAgentId) return
    let contactId = e.contactId ?? null
    if (!contactId) {
      const conv = await tenantDb(e.workspaceId)
        .conversations.findFirst({ select: { contact_id: true }, where: { id: e.conversationId } })
        .catch(() => null)
      contactId = conv?.contact_id ?? null
    }
    await dispatch({
      workspaceId: e.workspaceId,
      triggerType: 'conversation_assigned',
      contactId,
      context: { conversation_id: e.conversationId, agent_id: e.agentId, ...(e.chain?.length ? { chain: e.chain } : {}) },
    })
  })().catch((err) => console.error('[automations] conversation_assigned failed:', err instanceof Error ? err.message : err))
}

export interface TagAddedEvent {
  workspaceId: string
  contactId: string | null
  tagId: string
  /** The conversation it was tagged on; else the contact's latest one. */
  conversationId?: string | null
  chain?: string[]
}

/** Fires tag_added (once per tag that was really added). */
export function emitTagAdded(e: TagAddedEvent): Promise<void> {
  return (async () => {
    const conversationId = e.conversationId ?? (e.contactId ? await latestConversationId(e.workspaceId, e.contactId) : null)
    await dispatch({
      workspaceId: e.workspaceId,
      triggerType: 'tag_added',
      contactId: e.contactId,
      context: {
        tag_id: e.tagId,
        ...(conversationId ? { conversation_id: conversationId } : {}),
        ...(e.chain?.length ? { chain: e.chain } : {}),
      },
    })
  })().catch((err) => console.error('[automations] tag_added failed:', err instanceof Error ? err.message : err))
}

/**
 * Adds tags to a contact (existing links stay as they are) and fires
 * tag_added for the ones that were new. Returns the new tag ids. Throws
 * when the write fails, like the create it replaces.
 */
export async function addContactTags(input: {
  workspaceId: string
  contactId: string
  tagIds: string[]
  conversationId?: string | null
  chain?: string[]
  /** false: the caller fires the event itself (e.g. once with a conversation tag). */
  emit?: boolean
}): Promise<string[]> {
  const ids = [...new Set(input.tagIds.filter(Boolean))]
  if (!ids.length) return []
  const rows = await tenantDb(input.workspaceId).contact_tags.createManyAndReturn({
    data: ids.map((tag_id) => ({ workspace_id: input.workspaceId, contact_id: input.contactId, tag_id })),
    skipDuplicates: true,
    select: { tag_id: true },
  })
  const added = rows.map((r) => r.tag_id)
  if (input.emit !== false) {
    for (const tagId of added) {
      void emitTagAdded({ workspaceId: input.workspaceId, contactId: input.contactId, tagId, conversationId: input.conversationId, chain: input.chain })
    }
  }
  return added
}
