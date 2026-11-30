import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const completeJson = vi.fn()
vi.mock('@/lib/ai/llm', async (orig) => ({ ...(await orig<typeof import('@/lib/ai/llm')>()), completeJson: (...a: unknown[]) => completeJson(...a) }))

const pg = await pgTest()
// Without a test database the pure tests still load the module: the Prisma
// client only connects on its first query.
process.env.DATABASE_URL ??= 'postgresql://unused@127.0.0.1:1/unused'
const { extract, faqsPrompt, normalizeFaqs, saveFaqs, FAQS_SCHEMA } = await import('./importer')
import type { Workspace } from '@/lib/workspace/types'

const ws = (over: Partial<Workspace> = {}) =>
  ({ id: 'w1', name: 'Barbería Don Pepe', industry: 'barbershop', currency: 'COP', locale: 'es', business_type_detail: null, settings: {}, ...over }) as Workspace

describe('import prompts', () => {
  it('use the industry nouns and the workspace currency, never a hard-coded one', () => {
    const r = faqsPrompt(ws({ industry: 'restaurant', currency: 'ARS', settings: { labels: { en: { customer: 'Diner' } } } }))
    expect(r).toContain('Restaurant')
    expect(r).toContain('diner')
    expect(r).toContain('ARS')
  })
})

describe('normalizeFaqs', () => {
  it('drops incomplete rows', () => {
    expect(normalizeFaqs([{ question: '¿Abren?', answer: 'Sí' }, { question: 'x' }])).toEqual([
      { question: '¿Abren?', answer: 'Sí', keywords: '' },
    ])
  })
})

describe('extract', () => {
  it('calls the shared LLM helper and parses fenced JSON', async () => {
    completeJson.mockResolvedValueOnce('```json\n{"faqs":[{"question":"¿Abren?"}]}\n```')
    const out = await extract('sys', '¿Abren? Sí', FAQS_SCHEMA, 'faqs', 'ws-1')
    expect(out).toEqual([{ question: '¿Abren?' }])
    expect(completeJson).toHaveBeenCalledWith(
      expect.objectContaining({
        system: 'sys',
        schema: FAQS_SCHEMA,
        turns: [{ role: 'user', content: '¿Abren? Sí' }],
        meter: { workspaceId: 'ws-1', purpose: 'import' },
      }),
    )
  })
})

// Real PostgreSQL (skipped without TEST_DATABASE_URL).
describe.skipIf(!pg)('saveFaqs', () => {
  let made: Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  beforeAll(async () => {
    made = await pg!.workspace({ businessType: 'barbershop' })
  })
  afterAll(async () => {
    if (made) await pg!.cleanup(made)
  })

  it('inserts into the workspace and returns how many were saved', async () => {
    expect(await saveFaqs(made.workspaceId, [{ question: '¿Abren?', answer: 'Sí', keywords: '' }])).toBe(1)
    expect(await made.db.faqs.findFirstOrThrow({ where: { question: '¿Abren?' } })).toMatchObject({ answer: 'Sí', keywords: null })
  })
})
