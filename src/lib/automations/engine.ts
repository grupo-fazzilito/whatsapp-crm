import type {
  AiFollowupStepConfig,
  Automation,
  AutomationLogStepResult,
  AutomationStep,
  AutomationTriggerType,
  ConditionStepConfig,
  KeywordMatchTriggerConfig,
  SendMessageStepConfig,
  SendTemplateStepConfig,
  SendWebhookStepConfig,
  TagStepConfig,
  UpdateContactFieldStepConfig,
  WaitStepConfig,
  CreateDealStepConfig,
  AssignConversationStepConfig,
} from '@/types'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import type { AiAgentRow } from '@/lib/ai/types'
import { tenantDb } from '@/lib/db/tenant'
import { markAssigned, pickAssignee } from '@/lib/inbox/server'
import { engineSendText, engineSendTemplate } from './meta-send'
import { conversationWindow, loadConversationInfo, type ConversationInfo } from './followups'
import { supportsTemplates, windowClosedMessage } from './followup-rules'
import { addContactTags, emitConversationAssigned } from './events'

/** automations rows carry workspace_id since migration 021. */
type WsAutomation = Automation & { workspace_id: string }

// ------------------------------------------------------------
// Public API
// ------------------------------------------------------------

export interface AutomationContext {
  /** Raw message text, for keyword_match + message_content conditions. */
  message_text?: string
  /** Conversation the event belongs to, if any. */
  conversation_id?: string
  /** Arbitrary variables accumulated during execution. */
  vars?: Record<string, unknown>
  /** The tag id that was added, for tag_added trigger. */
  tag_id?: string
  /** Agent the conversation was assigned to, for conversation_assigned. */
  agent_id?: string
  /** Where the customer arrived from, for origin_touch. */
  origin?: { source_type: string; link_id: string | null; source_id: string | null }
  /**
   * Run started by the no_reply trigger ("seguimiento"). Its parked waits
   * are cancelled when the customer writes, and its sends never re-arm
   * follow-up schedules.
   */
  followup?: boolean
  /**
   * Automations whose actions caused this event (add_tag → tag_added,
   * assign_conversation → conversation_assigned). They don't run again for
   * it, and the chain stops at MAX_CHAIN_DEPTH, so automations can't loop.
   */
  chain?: string[]
  /** Scheduled run: the slot it belongs to ('YYYY-MM-DDTHH:mm'). */
  scheduled_slot?: string
}

/** Automation-caused events nest at most this deep. */
export const MAX_CHAIN_DEPTH = 3

export interface DispatchInput {
  workspaceId: string
  triggerType: AutomationTriggerType
  contactId?: string | null
  context?: AutomationContext
}

/**
 * Fire all active automations matching the given trigger for a workspace.
 *
 * Must never throw — callers use fire-and-forget from the webhook.
 * All errors are caught and logged; per-automation failures are
 * recorded into automation_logs with status='failed'.
 */
export async function runAutomationsForTrigger(input: DispatchInput): Promise<void> {
  try {
    const chain = input.context?.chain ?? []
    if (chain.length >= MAX_CHAIN_DEPTH) {
      console.warn('[automations] chain too deep, not firing', input.triggerType, chain)
      return
    }
    let automations: WsAutomation[]
    try {
      automations = (await tenantDb(input.workspaceId).automations.findMany({
        where: { workspace_id: input.workspaceId, trigger_type: input.triggerType, is_active: true },
      })) as unknown as WsAutomation[]
    } catch (error) {
      console.error('[automations] fetch failed:', error)
      return
    }
    if (automations.length === 0) return

    for (const automation of automations) {
      if (chain.includes(automation.id)) continue
      if (!triggerMatches(automation, input.context)) continue
      try {
        await executeAutomation(automation, input)
      } catch (err) {
        console.error('[automations] execute failed:', automation.id, err)
      }
    }
  } catch (err) {
    console.error('[automations] dispatch failed:', err)
  }
}

/**
 * Resume a run that was parked at a wait step. Called from the cron
 * endpoint after it grabs a due `automation_pending_executions` row.
 */
export async function resumePendingExecution(pending: {
  id: string
  automation_id: string
  workspace_id: string
  contact_id: string | null
  log_id: string | null
  parent_step_id: string | null
  branch: 'yes' | 'no' | null
  next_step_position: number
  context: AutomationContext
}): Promise<void> {
  let automation: WsAutomation | null = null
  let error: unknown = null
  try {
    automation = (await tenantDb(pending.workspace_id).automations.findFirst({
      where: { id: pending.automation_id, workspace_id: pending.workspace_id },
    })) as unknown as WsAutomation | null
  } catch (err) {
    error = err
  }

  if (error || !automation) {
    console.error('[automations] resume: missing automation', pending.automation_id, error)
    await markPending(pending.workspace_id, pending.id, 'failed')
    return
  }

  try {
    await executeStepsFrom({
      automation,
      contactId: pending.contact_id,
      context: pending.context ?? {},
      parentStepId: pending.parent_step_id,
      branch: pending.branch,
      startPosition: pending.next_step_position,
      logId: pending.log_id,
      triggerEvent: 'resumed_wait',
    })
    await markPending(pending.workspace_id, pending.id, 'done')
  } catch (err) {
    console.error('[automations] resume failed:', err)
    await markPending(pending.workspace_id, pending.id, 'failed')
  }
}

/**
 * Run one specific automation now (no trigger matching). Used by the
 * follow-up cron once a no_reply schedule is due.
 */
export async function runAutomationNow(automation: WsAutomation, input: DispatchInput): Promise<void> {
  await executeAutomation(automation, input)
}

// ------------------------------------------------------------
// Internal execution
// ------------------------------------------------------------

async function executeAutomation(automation: WsAutomation, input: DispatchInput) {
  let log: { id: string }
  try {
    log = await tenantDb(automation.workspace_id).automation_logs.create({
      data: {
        automation_id: automation.id,
        workspace_id: automation.workspace_id,
        contact_id: input.contactId ?? null,
        trigger_event: input.triggerType,
        steps_executed: [],
        status: 'success',
      },
    })
  } catch (logErr) {
    console.error('[automations] cannot create log:', logErr)
    return
  }

  await executeStepsFrom({
    automation,
    contactId: input.contactId ?? null,
    context: input.context ?? {},
    parentStepId: null,
    branch: null,
    startPosition: 0,
    logId: log.id,
    triggerEvent: input.triggerType,
  })

  // Atomic counter update via the SQL function from migration 007.
  // Doing this with a client-side read-modify-write raced when the
  // same automation fired for two contacts simultaneously — both
  // would read N and both write N+1, losing one count permanently.
  try {
    await prisma.$executeRaw`SELECT public.increment_automation_execution_count(${automation.id}::uuid)`
  } catch (rpcErr) {
    console.error('[automations] increment counter failed:', rpcErr)
  }
}

interface ExecuteArgs {
  automation: WsAutomation
  contactId: string | null
  context: AutomationContext
  parentStepId: string | null
  branch: 'yes' | 'no' | null
  startPosition: number
  logId: string | null
  triggerEvent: string
}

async function executeStepsFrom(args: ExecuteArgs): Promise<void> {
  const ws = args.automation.workspace_id
  const db = tenantDb(ws)

  let steps: AutomationStep[]
  try {
    steps = (await db.automation_steps.findMany({
      where: {
        automation_id: args.automation.id,
        position: { gte: args.startPosition },
        ...(args.parentStepId === null
          ? { parent_step_id: null }
          : { parent_step_id: args.parentStepId, branch: args.branch ?? 'yes' }),
      },
      orderBy: { position: 'asc' },
    })) as unknown as AutomationStep[]
  } catch (stepsErr) {
    await finalizeLog(ws, args.logId, 'failed', stepsErr instanceof Error ? stepsErr.message : String(stepsErr))
    return
  }
  if (steps.length === 0) {
    if (args.parentStepId === null && args.logId) {
      await finalizeLog(ws, args.logId, 'success', null)
    }
    return
  }

  const results: AutomationLogStepResult[] = []
  let status: 'success' | 'partial' | 'failed' = 'success'
  let errorMessage: string | null = null

  for (const step of steps) {
    // `wait` is the suspension point: enqueue and stop processing this
    // scope. The cron endpoint will pick it up later.
    if (step.step_type === 'wait') {
      const cfg = step.step_config as WaitStepConfig
      const ms = waitMs(cfg)
      await quiet(
        db.automation_pending_executions.create({
          data: {
            automation_id: args.automation.id,
            workspace_id: args.automation.workspace_id,
            contact_id: args.contactId,
            log_id: args.logId,
            parent_step_id: args.parentStepId,
            branch: args.branch,
            next_step_position: step.position + 1,
            context: args.context as Prisma.InputJsonValue,
            run_at: new Date(Date.now() + ms).toISOString(),
            status: 'pending',
          },
        }),
      )
      results.push({
        step_id: step.id,
        step_type: step.step_type,
        status: 'success',
        detail: `waiting ${cfg.amount} ${cfg.unit}`,
      })
      status = 'partial'
      await appendResults(ws, args.logId, results, status, errorMessage)
      return
    }

    try {
      if (step.step_type === 'condition') {
        const cfg = step.step_config as ConditionStepConfig
        const taken = await evaluateCondition(cfg, args)
        results.push({
          step_id: step.id,
          step_type: 'condition',
          status: 'success',
          detail: `branch=${taken ? 'yes' : 'no'}`,
        })
        // Recurse into the chosen branch at position 0 (children use their
        // own ordering within the branch scope).
        await executeStepsFrom({
          ...args,
          parentStepId: step.id,
          branch: taken ? 'yes' : 'no',
          startPosition: 0,
          logId: args.logId,
        })
        continue
      }

      const detail = await runStep(step, args)
      results.push({
        step_id: step.id,
        step_type: step.step_type,
        status: 'success',
        detail,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      results.push({
        step_id: step.id,
        step_type: step.step_type,
        status: 'failed',
        detail: msg,
      })
      status = 'failed'
      errorMessage = msg
      break
    }
  }

  if (args.parentStepId === null) {
    await appendResults(ws, args.logId, results, status, errorMessage)
  } else {
    // Nested branch — just append results; parent scope decides final status.
    await appendResults(ws, args.logId, results, null, errorMessage)
  }
}

async function runStep(step: AutomationStep, args: ExecuteArgs): Promise<string> {
  const db = tenantDb(args.automation.workspace_id)

  switch (step.step_type) {
    case 'send_message': {
      const cfg = step.step_config as SendMessageStepConfig
      if (!args.contactId) throw new Error('send_message needs a contact')
      const text = interpolate(cfg.text, args)
      if (!text.trim()) throw new Error('send_message has empty text')
      const conversationId = await resolveConversationId(args)
      await assertWindowOpen(args, conversationId)
      const { whatsapp_message_id } = await engineSendText({
        workspaceId: args.automation.workspace_id,
        conversationId,
        contactId: args.contactId,
        text,
        extra: sendExtra(args),
      })
      return `sent via Meta (${whatsapp_message_id})`
    }

    case 'ai_followup': {
      const cfg = (step.step_config ?? {}) as AiFollowupStepConfig
      if (!args.contactId) throw new Error('ai_followup needs a contact')
      const conversationId = await resolveConversationId(args)
      const info = await assertWindowOpen(args, conversationId)
      const agentId = cfg.agent_id || info.conversationAgentId || info.channelAgentId
      if (!agentId) throw new Error('No hay un agente de IA para este seguimiento: elige uno en el paso o asigna uno al canal')
      const agent = await db.ai_agents
        .findFirst({ where: { id: agentId, workspace_id: args.automation.workspace_id } })
        .catch(() => null)
      if (!agent) throw new Error('El agente de IA del seguimiento ya no existe')
      // Lazy: the AI layer is server-only and pulls the LLM providers.
      const { generateFollowup, loadFollowupInput } = await import('@/lib/ai/followup')
      const { LlmUnavailableError } = await import('@/lib/ai/llm')
      const { canSpend, spend } = await import('@/lib/billing/credits')
      if (!(await canSpend(args.automation.workspace_id, 'followup'))) throw new Error('Sin créditos de IA: revisa tu plan para enviar seguimientos con IA')
      let text: string
      try {
        text = await generateFollowup(
          await loadFollowupInput({
            workspaceId: args.automation.workspace_id,
            conversationId,
            agent: agent as AiAgentRow,
            channelType: info.channelType,
            channelId: info.channelId,
            instructions: cfg.instructions ? interpolate(cfg.instructions, args) : null,
          }),
        )
      } catch (err) {
        if (err instanceof LlmUnavailableError) throw new Error(`IA no disponible: ${err.message}`)
        throw err
      }
      const { whatsapp_message_id } = await engineSendText({
        workspaceId: args.automation.workspace_id,
        conversationId,
        contactId: args.contactId,
        text,
        extra: { ...sendExtra(args), aiAgentId: agent.id },
      })
      await spend(args.automation.workspace_id, 'followup', { conversationId })
      return `AI follow-up sent (${whatsapp_message_id || 'ok'}): ${text.slice(0, 120)}`
    }

    case 'send_template': {
      const cfg = step.step_config as SendTemplateStepConfig
      if (!args.contactId) throw new Error('send_template needs a contact')
      if (!cfg.template_name) throw new Error('send_template needs template_name')
      const conversationId = await resolveConversationId(args)
      const convInfo = await loadConversationInfo(args.automation.workspace_id, conversationId)
      if (convInfo && !supportsTemplates(convInfo.channelType)) {
        throw new Error('Las plantillas solo funcionan en canales de WhatsApp')
      }
      // Meta templates use positional {{1}}, {{2}}, … placeholders, so
      // we MUST emit params in strict numeric order. Lexicographic sort
      // of "1", "2", …, "10" yields "1", "10", "2", … which silently
      // scrambles every template with ≥10 variables.
      const params = cfg.variables
        ? Object.keys(cfg.variables)
            .sort((a, b) => {
              const na = Number(a)
              const nb = Number(b)
              const aNum = Number.isFinite(na)
              const bNum = Number.isFinite(nb)
              if (aNum && bNum) return na - nb
              if (aNum) return -1
              if (bNum) return 1
              return a.localeCompare(b)
            })
            .map((k) => String(cfg.variables![k]))
        : []
      const { whatsapp_message_id } = await engineSendTemplate({
        workspaceId: args.automation.workspace_id,
        conversationId,
        contactId: args.contactId,
        templateName: cfg.template_name,
        language: cfg.language,
        params,
        extra: sendExtra(args),
      })
      return `template sent via Meta (${whatsapp_message_id})`
    }

    case 'add_tag': {
      const cfg = step.step_config as TagStepConfig
      if (!args.contactId || !cfg.tag_id) throw new Error('add_tag needs contact + tag_id')
      // ON CONFLICT (contact_id, tag_id) DO NOTHING; a new tag fires tag_added
      // with this automation in the chain (it won't trigger itself).
      await quiet(
        addContactTags({
          workspaceId: args.automation.workspace_id,
          contactId: args.contactId,
          tagIds: [cfg.tag_id],
          conversationId: args.context.conversation_id ?? null,
          chain: chainOf(args),
        }),
      )
      return `tag ${cfg.tag_id} added`
    }

    case 'remove_tag': {
      const cfg = step.step_config as TagStepConfig
      if (!args.contactId || !cfg.tag_id) throw new Error('remove_tag needs contact + tag_id')
      await quiet(
        db.contact_tags.deleteMany({
          where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId, tag_id: cfg.tag_id },
        }),
      )
      return `tag ${cfg.tag_id} removed`
    }

    case 'assign_conversation': {
      const cfg = step.step_config as AssignConversationStepConfig
      if (!args.contactId) throw new Error('assign_conversation needs a contact')
      let agentId = cfg.agent_id
      // Automatic: the next available person, by the workspace's mode
      // (by turn, or fewest open conversations).
      if (cfg.mode === 'round_robin') agentId = (await pickAssignee(args.automation.workspace_id, null).catch(() => null)) ?? undefined
      if (!agentId) return 'no agent resolved'
      // Only the conversations that change hands fire conversation_assigned.
      const before = await db.conversations
        .findMany({
          select: { id: true, assigned_agent_id: true },
          where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId },
        })
        .catch(() => [])
      await quiet(
        db.conversations.updateMany({
          where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId },
          data: { assigned_agent_id: agentId },
        }),
      )
      if (cfg.mode === 'round_robin') await markAssigned(args.automation.workspace_id, agentId)
      for (const conv of before) {
        void emitConversationAssigned({
          workspaceId: args.automation.workspace_id,
          conversationId: conv.id,
          agentId,
          previousAgentId: conv.assigned_agent_id,
          contactId: args.contactId,
          chain: chainOf(args),
        })
      }
      return `assigned to ${agentId}`
    }

    case 'update_contact_field': {
      const cfg = step.step_config as UpdateContactFieldStepConfig
      if (!args.contactId) throw new Error('update_contact_field needs a contact')
      const allowed = new Set(['name', 'email', 'company'])
      if (!allowed.has(cfg.field)) {
        return `field ${cfg.field} not writable from automations`
      }
      await quiet(
        db.contacts.updateMany({
          where: { id: args.contactId, workspace_id: args.automation.workspace_id },
          data: { [cfg.field]: cfg.value, updated_at: new Date().toISOString() },
        }),
      )
      return `${cfg.field} updated`
    }

    case 'create_deal': {
      const cfg = step.step_config as CreateDealStepConfig
      if (!cfg.pipeline_id || !cfg.stage_id) throw new Error('create_deal needs pipeline + stage')
      await quiet(
        db.deals.create({
          data: {
            workspace_id: args.automation.workspace_id,
            pipeline_id: cfg.pipeline_id,
            stage_id: cfg.stage_id,
            contact_id: args.contactId,
            title: interpolate(cfg.title, args),
            value: cfg.value ?? 0,
            status: 'open',
          },
        }),
      )
      return 'deal created'
    }

    case 'send_webhook': {
      const cfg = step.step_config as SendWebhookStepConfig
      if (!cfg.url) throw new Error('send_webhook needs url')
      const body = cfg.body_template ? interpolate(cfg.body_template, args) : JSON.stringify(args.context)
      const res = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(cfg.headers ?? {}) },
        body,
      })
      if (!res.ok) throw new Error(`webhook returned ${res.status}`)
      return `webhook ${res.status}`
    }

    case 'close_conversation': {
      if (!args.contactId) throw new Error('close_conversation needs a contact')
      await quiet(
        db.conversations.updateMany({
          where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId },
          data: { status: 'closed', updated_at: new Date().toISOString() },
        }),
      )
      return 'conversation closed'
    }

    default:
      return `unknown step: ${step.step_type}`
  }
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

/** The chain for events this run causes: the incoming chain plus this automation. */
function chainOf(args: ExecuteArgs): string[] {
  return [...(args.context.chain ?? []), args.automation.id]
}

/** Message metadata for automation sends; follow-up runs are flagged. */
function sendExtra(args: ExecuteArgs): { automationId: string; followup: boolean } {
  return { automationId: args.automation.id, followup: args.context.followup === true }
}

/**
 * Free-form messages only work inside the channel's reply window (24 h
 * after the customer's last message on WhatsApp / Instagram / Messenger).
 * Fail with a clear log instead of hitting the provider.
 */
async function assertWindowOpen(args: ExecuteArgs, conversationId: string): Promise<ConversationInfo> {
  const info = await loadConversationInfo(args.automation.workspace_id, conversationId)
  if (!info) throw new Error('conversation not found for this workspace')
  const w = await conversationWindow(info, args.automation.workspace_id)
  if (!w.open) throw new Error(windowClosedMessage(w.hours))
  return info
}

/**
 * Pick the conversation a send-type step should use. Prefer the id the
 * webhook handed us (it's the one that just got the inbound message);
 * fall back to the contact's conversation for resumed/wait paths and
 * manual engine POSTs. Throws if none exists — send steps have
 * no meaningful target without a conversation.
 */
async function resolveConversationId(args: ExecuteArgs): Promise<string> {
  const fromCtx = args.context.conversation_id
  if (fromCtx) return fromCtx
  if (!args.contactId) throw new Error('cannot resolve conversation: no contact')
  let data: { id: string }[]
  try {
    // take 2: maybeSingle() failed when the contact had several conversations.
    data = await tenantDb(args.automation.workspace_id).conversations.findMany({
      select: { id: true },
      where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId },
      take: 2,
    })
  } catch (error) {
    throw new Error(`conversation lookup failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (data.length > 1) throw new Error('conversation lookup failed: JSON object requested, multiple (or no) rows returned')
  if (!data[0]?.id) throw new Error('no conversation for contact')
  return data[0].id as string
}

/** Runs a write whose failure the engine ignores (supabase-js returned the error without throwing). */
async function quiet(op: Promise<unknown>): Promise<void> {
  try {
    await op
  } catch (err) {
    console.error('[automations] write failed:', err)
  }
}

export function triggerMatches(automation: Pick<Automation, 'trigger_type' | 'trigger_config'>, ctx: AutomationContext | undefined): boolean {
  const raw = (automation.trigger_config ?? {}) as Record<string, unknown>
  if (automation.trigger_type === 'origin_touch') return originMatches(raw, ctx?.origin)
  if (automation.trigger_type === 'tag_added') {
    // A tag_added automation without a tag never fires (activation requires one).
    const tagId = typeof raw.tag_id === 'string' ? raw.tag_id.trim() : ''
    return !!tagId && tagId === ctx?.tag_id
  }
  if (automation.trigger_type === 'conversation_assigned') {
    const agentId = typeof raw.agent_id === 'string' ? raw.agent_id.trim() : ''
    return !agentId || agentId === ctx?.agent_id
  }
  if (automation.trigger_type !== 'keyword_match') return true
  const cfg = automation.trigger_config as KeywordMatchTriggerConfig
  if (!cfg?.keywords || cfg.keywords.length === 0) return false
  const text = (ctx?.message_text ?? '').toString()
  if (!text) return false
  const haystack = cfg.case_sensitive ? text : text.toLowerCase()
  return cfg.keywords.some((raw) => {
    const k = cfg.case_sensitive ? raw : raw.toLowerCase()
    return cfg.match_type === 'exact' ? haystack === k : haystack.includes(k)
  })
}

/** origin_touch config { source?: 'any'|'ad'|'post'|'link', link_id?, ad_id? } against the arrival. */
export function originMatches(cfg: Record<string, unknown> | null | undefined, origin: AutomationContext['origin']): boolean {
  if (!origin) return false
  const source = typeof cfg?.source === 'string' ? cfg.source : 'any'
  if (source !== 'any' && source !== origin.source_type) return false
  if (source === 'link' && typeof cfg?.link_id === 'string' && cfg.link_id && cfg.link_id !== origin.link_id) return false
  if ((source === 'ad' || source === 'post') && typeof cfg?.ad_id === 'string' && cfg.ad_id.trim() && cfg.ad_id.trim() !== origin.source_id) return false
  return true
}

async function evaluateCondition(cfg: ConditionStepConfig, args: ExecuteArgs): Promise<boolean> {
  const db = tenantDb(args.automation.workspace_id)
  switch (cfg.subject) {
    case 'tag_presence': {
      if (!args.contactId || !cfg.operand) return false
      const count = await db.contact_tags
        .count({ where: { workspace_id: args.automation.workspace_id, contact_id: args.contactId, tag_id: cfg.operand } })
        .catch(() => null)
      return (count ?? 0) > 0
    }
    case 'contact_field': {
      if (!args.contactId || !cfg.operand) return false
      // Unknown column → error → no data → false, as with PostgREST.
      const data = await db.contacts
        .findFirst({
          select: { [cfg.operand]: true } as unknown as { id: true },
          where: { id: args.contactId, workspace_id: args.automation.workspace_id },
        })
        .catch(() => null)
      const v = (data as Record<string, unknown> | null)?.[cfg.operand]
      return v != null && String(v) === String(cfg.value ?? '')
    }
    case 'message_content': {
      const text = (args.context.message_text ?? '').toString()
      return text.toLowerCase().includes((cfg.value ?? '').toLowerCase())
    }
    case 'time_of_day': {
      // operand form "HH:mm-HH:mm" — true if now is within that window
      // (supports over-midnight ranges like "18:00-09:00").
      const [from, to] = (cfg.operand ?? '').split('-')
      if (!from || !to) return false
      const now = new Date()
      const mins = now.getHours() * 60 + now.getMinutes()
      const parse = (s: string) => {
        const [h, m] = s.split(':').map(Number)
        return (h || 0) * 60 + (m || 0)
      }
      const f = parse(from)
      const t = parse(to)
      return f <= t ? mins >= f && mins < t : mins >= f || mins < t
    }
    default:
      return false
  }
}

function waitMs(cfg: WaitStepConfig): number {
  const unitMs = cfg.unit === 'days' ? 86_400_000 : cfg.unit === 'hours' ? 3_600_000 : 60_000
  return Math.max(1_000, cfg.amount * unitMs)
}

function interpolate(s: string, args: ExecuteArgs): string {
  return s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
    const [ns, prop] = String(key).split('.')
    if (ns === 'message' && prop === 'text') return String(args.context.message_text ?? '')
    if (ns === 'vars' && prop) return String(args.context.vars?.[prop] ?? '')
    return ''
  })
}

async function appendResults(
  workspaceId: string,
  logId: string | null,
  newItems: AutomationLogStepResult[],
  status: 'success' | 'partial' | 'failed' | null,
  errorMessage: string | null,
) {
  if (!logId) return
  const db = tenantDb(workspaceId)
  const existing = await db.automation_logs
    .findFirst({ select: { steps_executed: true, status: true }, where: { id: logId } })
    .catch(() => null)
  const merged = [
    ...((existing?.steps_executed as AutomationLogStepResult[] | undefined) ?? []),
    ...newItems,
  ]
  const update: Record<string, unknown> = { steps_executed: merged }
  // Only overwrite status on the outermost scope — nested branches pass null.
  if (status !== null) {
    update.status = status
  }
  if (errorMessage) update.error_message = errorMessage
  await quiet(db.automation_logs.updateMany({ where: { id: logId }, data: update }))
}

async function finalizeLog(
  workspaceId: string,
  logId: string | null,
  status: 'success' | 'partial' | 'failed',
  errorMessage: string | null,
) {
  if (!logId) return
  await quiet(
    tenantDb(workspaceId).automation_logs.updateMany({ where: { id: logId }, data: { status, error_message: errorMessage } }),
  )
}

async function markPending(workspaceId: string, id: string, status: 'done' | 'failed') {
  await quiet(tenantDb(workspaceId).automation_pending_executions.updateMany({ where: { id }, data: { status } }))
}
