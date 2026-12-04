import 'server-only'
import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/server'
import type { McpPrincipal } from '@/lib/mcp/auth'
import { runAsMcpActor, type McpActor } from '@/lib/mcp/actor'
import { registerReadTools } from '@/lib/mcp/tools-read'
import { registerWriteTools } from '@/lib/mcp/tools-write'
import type { ToolSpec } from '@/lib/ai/llm-tools'
import type { AppLocale } from '@/i18n/config'

// Marian's tools: the MCP connector's tools, filtered for the person asking
// (role, sections, modules and inbox scope, exactly as in the panel), plus
// her own day tools. Each one runs in-process as that person.

export interface AssistantTool {
  name: string
  title: string
  description: string
  parameters: Record<string, unknown>
  /** Changes data or sends something: needs the person's confirmation. */
  write: boolean
  run(args: Record<string, unknown>): Promise<string>
}

type Handler = (args: Record<string, unknown>) => Promise<{ content: { type: string; text: string }[]; isError?: boolean }>
interface ToolMeta {
  title?: string
  description?: string
  inputSchema?: z.ZodObject
  annotations?: { readOnlyHint?: boolean }
}

export function assistantPrincipal(actor: McpActor): McpPrincipal {
  return { actor, connectionId: null, apiKeyId: null, clientName: 'Marian', token: '', clientId: 'assistant' }
}

function jsonSchemaOf(schema: z.ZodObject | undefined): Record<string, unknown> {
  if (!schema) return { type: 'object', properties: {} }
  try {
    const out = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>
    delete out.$schema
    return out
  } catch {
    return { type: 'object', properties: {} }
  }
}

/** The MCP tools this person may use. */
export function collectMcpTools(p: McpPrincipal): AssistantTool[] {
  const tools: AssistantTool[] = []
  const collector = {
    registerTool(name: string, meta: ToolMeta, handler: Handler) {
      const schema = meta.inputSchema
      tools.push({
        name,
        title: meta.title ?? name,
        description: meta.description ?? '',
        parameters: jsonSchemaOf(schema),
        write: meta.annotations?.readOnlyHint === false,
        run: async (args) => {
          const parsed = schema ? schema.safeParse(args ?? {}) : { success: true as const, data: args }
          if (!parsed.success) return `ERROR: invalid arguments: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`
          const res = await runAsMcpActor(p.actor, () => handler(parsed.data as Record<string, unknown>))
          const text = res.content.map((c) => c.text).join('\n')
          return res.isError ? `ERROR: ${text}` : text
        },
      })
    },
  } as unknown as McpServer
  registerReadTools(collector, p)
  registerWriteTools(collector, p)
  return tools
}

/** Everything Marian can use for this person: the MCP tools plus her day tools. */
export async function collectTools(actor: McpActor, locale: AppLocale): Promise<AssistantTool[]> {
  const { dayTools } = await import('./day')
  return [...dayTools(actor, locale), ...collectMcpTools(assistantPrincipal(actor))]
}

export function toolSpecs(tools: AssistantTool[]): ToolSpec[] {
  return tools.map((t) => ({ name: t.name, description: `${t.title}. ${t.description}`.slice(0, 1000), parameters: t.parameters }))
}
