import 'server-only'
import { chatWithTools, type ToolMessage } from '@/lib/ai/llm-tools'
import { createTranslator } from '@/i18n/translate'
import type { AppLocale } from '@/i18n/config'
import type { McpActor } from '@/lib/mcp/actor'
import { buildPrompt } from './prompt'
import { MAX_PENDING, signPending } from './pending'
import { collectTools, toolSpecs, type AssistantTool } from './tools'

// One question to Marian: up to MAX_STEPS rounds of the model choosing tools.
// Read tools run right away; tools that change something stop the loop and
// come back, all together, as pending actions the person must confirm.

export const MAX_STEPS = 5
const MAX_TOOL_TEXT = 12_000

export interface ChatLine {
  role: 'user' | 'assistant'
  content: string
}

export interface PendingAction {
  token: string
  /** One line per change. */
  summary: string
  count: number
}

export interface AssistantReply {
  reply: string
  pending: PendingAction | null
  links: { label: string; url: string; kind: 'pdf' | 'link' }[]
}

function argsSummary(args: Record<string, unknown>): string {
  const parts = Object.entries(args)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
  const s = parts.join(' · ')
  return s.length > 300 ? `${s.slice(0, 297)}…` : s
}

export async function runAssistant(input: {
  actor: McpActor
  locale: AppLocale
  history: ChatLine[]
  /** Tools override (tests). */
  tools?: AssistantTool[]
}): Promise<AssistantReply> {
  const { actor, locale } = input
  const t = createTranslator(locale)
  const tools = input.tools ?? (await collectTools(actor, locale))
  const byName = new Map(tools.map((x) => [x.name, x]))
  const specs = toolSpecs(tools)
  const messages: ToolMessage[] = [
    { role: 'system', content: buildPrompt(actor, locale) },
    ...input.history.slice(-20).map((l) => ({ role: l.role, content: l.content.slice(0, 4000) })),
  ]
  const links: AssistantReply['links'] = []
  const meter = { workspaceId: actor.workspace.id, purpose: 'assistant' }

  for (let step = 0; step < MAX_STEPS; step++) {
    const r = await chatWithTools({ messages, tools: specs, meter })
    if (r.toolCalls.length === 0) return { reply: r.text.trim(), pending: null, links }

    const writes = r.toolCalls.filter((c) => byName.get(c.name)?.write).slice(0, MAX_PENDING)
    if (writes.length) {
      const actions = writes.map((c) => ({ tool: c.name, args: c.arguments }))
      const token = signPending({ actions, userId: actor.user.id, workspaceId: actor.workspace.id })
      const summary = writes.map((c) => [byName.get(c.name)!.title, argsSummary(c.arguments)].filter(Boolean).join(' — ')).join('\n')
      // Our own words, not the model's: it may say «done» before anything ran.
      const reply = writes.length === 1 ? t('assistant.confirmAsk') : t('assistant.confirmAskMany', { n: String(writes.length) })
      return { reply, pending: { token, summary, count: writes.length }, links }
    }

    messages.push({ role: 'assistant', content: r.text, tool_calls: r.toolCalls })
    for (const call of r.toolCalls) {
      const tool = byName.get(call.name)
      let out: string
      try {
        out = tool ? await tool.run(call.arguments) : `ERROR: unknown tool ${call.name}`
      } catch (err) {
        console.error('[assistant] tool failed:', call.name, err instanceof Error ? err.message : err)
        out = 'ERROR: the tool failed'
      }
      if (call.name === 'day_report_pdf') {
        try {
          const res = JSON.parse(out) as { ok: boolean; url?: string }
          if (res.ok && res.url) links.push({ label: t('assistant.downloadPdf'), url: res.url, kind: 'pdf' })
        } catch {
          // not JSON: the model reads the error text
        }
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: out.length > MAX_TOOL_TEXT ? `${out.slice(0, MAX_TOOL_TEXT)}…(truncated)` : out })
    }
  }

  // Too many steps: answer with what she has, no more tools.
  const last = await chatWithTools({ messages: [...messages, { role: 'user', content: 'Answer now with what you have, without calling more tools.' }], tools: [], meter })
  return { reply: last.text.trim(), pending: null, links }
}
