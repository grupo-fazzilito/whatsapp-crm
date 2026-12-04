import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import type { McpPrincipal } from './auth'

// Log of every change an MCP client made, with how to undo it. Undo deletes
// what was created, or puts back the fields an update changed.

/** Tables (and their fields) an undo may touch. */
const UNDOABLE = {
  ai_agents: ['name', 'description', 'persona', 'tone', 'instructions', 'language', 'skills', 'greeting_message', 'after_hours_message', 'escalation_keywords', 'business_hours_only', 'enabled', 'model', 'transfer_agent_ids', 'training_context', 'handover_mode', 'handover_user_id', 'handover_team_id', 'crm_actions'],
  faqs: ['question', 'answer', 'keywords', 'ai_agent_ids'],
  automations: ['name', 'description', 'is_active'],
  flows: ['name', 'description', 'status'],
  quick_replies: ['shortcut', 'title', 'body'],
  comment_rules: [] as string[],
  message_templates: ['button_rules'],
  tags: [] as string[],
  pipelines: [] as string[],
} as const

export type UndoModel = keyof typeof UNDOABLE

export type UndoSpec = { kind: 'delete'; model: UndoModel; id: string } | { kind: 'restore'; model: UndoModel; id: string; data: Record<string, unknown> }

export interface ActivityInput {
  tool: string
  summary: string
  targetType?: string
  targetId?: string | null
  undo?: UndoSpec | null
}

/** Never throws: a failed log must not fail the change itself. */
export async function logActivity(p: McpPrincipal, a: ActivityInput): Promise<string | null> {
  try {
    const row = await prisma.mcp_activity.create({
      data: {
        workspace_id: p.actor.workspace.id,
        connection_id: p.connectionId,
        api_key_id: p.apiKeyId,
        user_id: p.actor.user.id,
        client_name: p.clientName,
        tool: a.tool,
        summary: a.summary.slice(0, 500),
        target_type: a.targetType ?? null,
        target_id: a.targetId ?? null,
        undo: (a.undo ?? undefined) as object | undefined,
      },
      select: { id: true },
    })
    return row.id
  } catch (err) {
    console.error('[mcp] activity log failed:', err instanceof Error ? err.message : err)
    return null
  }
}

/** Only the whitelisted fields of `before` that the update touched. */
export function restoreData(model: UndoModel, before: Record<string, unknown>, changed: readonly string[]): Record<string, unknown> {
  const allowed = new Set<string>(UNDOABLE[model])
  const out: Record<string, unknown> = {}
  for (const k of changed) if (allowed.has(k) && k in before) out[k] = before[k]
  return out
}

export type UndoResult = { ok: true } | { ok: false; error: 'not_found' | 'already_undone' | 'not_undoable' | 'gone' }

/** `onlyOwn`: a member who isn't an admin may only undo what their own connection did. */
export async function undoActivity(workspaceId: string, activityId: string, userId: string, opts: { onlyOwn?: boolean } = {}): Promise<UndoResult> {
  const row = await prisma.mcp_activity.findFirst({ where: { id: activityId, workspace_id: workspaceId, ...(opts.onlyOwn ? { user_id: userId } : {}) } })
  if (!row) return { ok: false, error: 'not_found' }
  if (row.undone_at) return { ok: false, error: 'already_undone' }
  const spec = row.undo as UndoSpec | null
  if (!spec || !(spec.model in UNDOABLE)) return { ok: false, error: 'not_undoable' }

  const db = tenantDb(workspaceId) as unknown as Record<UndoModel, { deleteMany: (a: unknown) => Promise<{ count: number }>; updateMany: (a: unknown) => Promise<{ count: number }> }>
  const model = db[spec.model]
  let count = 0
  if (spec.kind === 'delete') {
    count = (await model.deleteMany({ where: { id: spec.id } })).count
  } else {
    const data = restoreData(spec.model, spec.data, Object.keys(spec.data))
    if (Object.keys(data).length === 0) return { ok: false, error: 'not_undoable' }
    count = (await model.updateMany({ where: { id: spec.id }, data })).count
  }
  if (count === 0) return { ok: false, error: 'gone' }
  await prisma.mcp_activity.updateMany({ where: { id: row.id, undone_at: null }, data: { undone_at: new Date(), undone_by: userId } })
  return { ok: true }
}
