import 'server-only'
import { NextResponse } from 'next/server'
import { getPreset, industryLabel } from '@/lib/industries'
import { completeJson, LlmUnavailableError, parseJsonLoose } from '@/lib/ai/llm'
import { tenantDb } from '@/lib/db/tenant'
import type { Workspace } from '@/lib/workspace/types'

// AI-assisted bulk import of FAQs, phrased with the workspace's own
// industry nouns.

export const MAX_FAQS = 50
export const MAX_TEXT = 30_000

export interface ImportedFaq {
  question: string
  answer: string
  keywords: string
}

function businessLine(ws: Workspace) {
  const loc = ws.locale === 'en' ? 'en' : 'es'
  const preset = getPreset(ws.industry)
  const kind = ws.business_type_detail ? `${preset.name.en} (${ws.business_type_detail})` : preset.name.en
  return { loc, preset, kind }
}

export function faqsPrompt(ws: Workspace): string {
  const { loc, kind } = businessLine(ws)
  const customer = industryLabel(ws.industry, 'customer', 'en', ws.settings)
  return `You are a data extraction assistant for "${ws.name}", a business of type: ${kind}.
Analyze the provided content and extract Frequently Asked Questions a ${customer.toLowerCase()} might ask, with the business's answer.

For each FAQ extract:
- "question": the question as a ${customer.toLowerCase()} would ask it.
- "answer": the business's answer, clear and under 300 characters. Amounts are in ${ws.currency}.
- "keywords": 3-5 comma-separated trigger keywords.

Keep the original language of the content (the business works in ${loc === 'es' ? 'Spanish' : 'English'}). Never invent answers that are not in the content.
Return at most ${MAX_FAQS} items as JSON: {"faqs":[...]}. If nothing is found return {"faqs":[]}.`
}

export const FAQS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    faqs: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          question: { type: 'STRING' },
          answer: { type: 'STRING' },
          keywords: { type: 'STRING' },
        },
        required: ['question', 'answer'],
      },
    },
  },
  required: ['faqs'],
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function normalizeFaqs(raw: unknown): ImportedFaq[] {
  if (!Array.isArray(raw)) return []
  const out: ImportedFaq[] = []
  for (const r of raw.slice(0, MAX_FAQS)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const question = str(o.question, 300)
    const answer = str(o.answer, 2000)
    if (!question || !answer) continue
    out.push({ question, answer, keywords: str(o.keywords, 300) })
  }
  return out
}

/** Runs the extraction model; returns the parsed list under `key`. */
export async function extract(
  system: string,
  content: string,
  schema: Record<string, unknown>,
  key: 'faqs',
  workspaceId: string,
) {
  const text = await completeJson({
    meter: { workspaceId, purpose: 'import' },
    system,
    turns: [{ role: 'user', content: content.slice(0, MAX_TEXT) }],
    schema,
    temperature: 0.1,
    timeoutMs: 40_000,
  })
  const parsed = parseJsonLoose<Record<string, unknown>>(text)
  return parsed?.[key] ?? []
}

export function importError(err: unknown) {
  if (err instanceof LlmUnavailableError) {
    return NextResponse.json({ error: 'IA no disponible: un administrador de la plataforma debe configurar un proveedor de IA (Panel de administración → Configuración).' }, { status: 503 })
  }
  const aborted = err instanceof Error && err.name === 'AbortError'
  console.error('[business import]', err)
  return NextResponse.json(
    { error: aborted ? 'The AI took too long to answer. Try with less text.' : 'Could not analyze the content.' },
    { status: aborted ? 504 : 500 },
  )
}

export async function saveFaqs(workspaceId: string, items: ImportedFaq[]) {
  if (items.length === 0) return 0
  const { count } = await tenantDb(workspaceId).faqs.createMany({
    data: items.map((f) => ({ ...f, keywords: f.keywords || null, workspace_id: workspaceId })),
  })
  return count
}
