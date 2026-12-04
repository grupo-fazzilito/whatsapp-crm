import 'server-only'
import { getAiConfig, type AiConfig, type AiProvider } from '@/lib/platform/settings'
import { LlmUnavailableError, providerBases, recordUsage, type UsageMeter } from './llm'

// Chat completion with function calling (OpenAI protocol), for the Marian
// assistant: DeepSeek first, then OpenAI / OpenRouter. Gemini is not used
// here (its function-calling protocol is different).

export interface ToolSpec {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface ToolMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: ToolCall[]
  tool_call_id?: string
}

export interface ToolChatRequest {
  messages: ToolMessage[]
  tools: ToolSpec[]
  meter?: UsageMeter
  timeoutMs?: number
}

export interface ToolChatResult {
  text: string
  toolCalls: ToolCall[]
}

const TOOL_PROVIDERS: AiProvider[] = ['deepseek', 'openai']

function parseArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>
  if (typeof raw !== 'string' || !raw.trim()) return {}
  try {
    const v = JSON.parse(raw)
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

function wireMessages(messages: ToolMessage[]) {
  return messages.map((m) => {
    if (m.role === 'assistant' && m.tool_calls?.length) {
      return {
        role: 'assistant',
        content: m.content || null,
        tool_calls: m.tool_calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.arguments) } })),
      }
    }
    if (m.role === 'tool') return { role: 'tool', content: m.content, tool_call_id: m.tool_call_id }
    return { role: m.role, content: m.content }
  })
}

function endpoint(provider: AiProvider, key: string, cfg: AiConfig): { url: string; model: string } {
  if (provider === 'deepseek') return { url: `${cfg.deepseekBaseUrl}/chat/completions`, model: cfg.models.deepseek || 'deepseek-chat' }
  const bases = providerBases()
  const viaOpenRouter = key.startsWith('sk-or-')
  return { url: `${viaOpenRouter ? bases.openrouter : bases.openai}/chat/completions`, model: cfg.models.openai || 'gpt-4o-mini' }
}

/** One answer from the first provider that responds: text and/or tool calls. */
export async function chatWithTools(req: ToolChatRequest, cfg?: AiConfig): Promise<ToolChatResult> {
  const config = cfg ?? (await getAiConfig())
  const providers = TOOL_PROVIDERS.filter((p) => !!config.keys[p])
  const errors: string[] = []
  for (const provider of providers) {
    const key = config.keys[provider]!
    const { url, model } = endpoint(provider, key, config)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), req.timeoutMs ?? 45_000)
    const started = Date.now()
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 2048,
          messages: wireMessages(req.messages),
          ...(req.tools.length ? { tools: req.tools.map((t) => ({ type: 'function', function: t })), tool_choice: 'auto' } : {}),
        }),
      })
      if (!res.ok) throw new Error(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`)
      const data = await res.json()
      const msg = data.choices?.[0]?.message ?? {}
      const u = data.usage ?? {}
      if (req.meter) {
        await recordUsage(req.meter, provider, {
          text: msg.content ?? '',
          model: data.model ?? model,
          usage: { input: u.prompt_tokens ?? 0, cachedInput: u.prompt_cache_hit_tokens ?? 0, output: u.completion_tokens ?? 0 },
        }, Date.now() - started)
      }
      const toolCalls: ToolCall[] = (Array.isArray(msg.tool_calls) ? msg.tool_calls : [])
        .filter((c: { function?: { name?: string } }) => c?.function?.name)
        .map((c: { id?: string; function: { name: string; arguments?: unknown } }, i: number) => ({
          id: c.id || `call_${i}`,
          name: c.function.name,
          arguments: parseArgs(c.function.arguments),
        }))
      const text = typeof msg.content === 'string' ? msg.content : ''
      if (!text.trim() && toolCalls.length === 0) throw new Error(`${provider}: empty answer`)
      return { text, toolCalls }
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err)
      errors.push(m.slice(0, 200))
      console.warn(`[ai] tools via ${provider} failed:`, m.slice(0, 200))
    } finally {
      clearTimeout(timer)
    }
  }
  throw new LlmUnavailableError(errors.length ? `AI providers failed (${errors.join(' | ')})` : 'No AI provider with tool calling configured (DeepSeek or OpenAI)')
}
