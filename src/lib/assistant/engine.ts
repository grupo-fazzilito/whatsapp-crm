import 'server-only'
import { chatWithTools, type ToolMessage } from '@/lib/ai/llm-tools'
import { createTranslator } from '@/i18n/translate'
import type { AppLocale } from '@/i18n/config'
import type { McpActor } from '@/lib/mcp/actor'
import { buildPrompt } from './prompt'
import { signPending } from './pending'
import { collectTools, toolSpecs, type AssistantTool } from './tools'

// One question to Marian: up to MAX_STEPS rounds of the model choosing tools.
// Read tools run right away; the first tool that changes something stops the
// loop and comes back as a pending action the person must confirm.

export const MAX_STEPS = 5
const MAX_TOOL_TEXT = 12_000

export interface ChatLine {
  role: 'user' | 'assistant'
  content: string
}

export interface PendingAction {
  token: string
  summary: string
  tool: string
  args: Record<string, unknown>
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

    const write = r.toolCalls.find((c) => byName.get(c.name)?.write)
    if (write) {
      const tool = byName.get(write.name)!
      const token = signPending({ tool: tool.name, args: write.arguments, userId: actor.user.id, workspaceId: actor.workspace.id })
      const summary = [tool.title, argsSummary(write.arguments)].filter(Boolean).join(' — ')
      return { reply: r.text.trim() || t('assistant.confirmAsk'), pending: { token, summary, tool: tool.name, args: write.arguments }, links }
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
