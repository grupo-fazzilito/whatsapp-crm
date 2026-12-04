import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/db/tenant', () => ({ tenantDb: () => ({}) }))
vi.mock('@/lib/platform/settings', () => ({ getAiConfig: vi.fn(), getPlatformSetting: vi.fn() }))

const { chatWithTools } = await import('./llm-tools')
const { LlmUnavailableError } = await import('./llm')

const cfg = (keys: Record<string, string>) => ({ keys, order: ['gemini', 'deepseek', 'openai'], models: {}, deepseekBaseUrl: 'https://api.deepseek.com', sources: {} }) as never

afterEach(() => vi.unstubAllGlobals())

describe('chatWithTools', () => {
  it('parses tool calls and text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model: 'deepseek-chat',
      choices: [{ message: { content: 'Un momento', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'day_summary', arguments: '{"a":1}' } }] } }],
    })))
    vi.stubGlobal('fetch', fetchMock)
    const r = await chatWithTools({ messages: [{ role: 'user', content: 'hola' }], tools: [{ name: 'day_summary', description: 'd', parameters: { type: 'object' } }] }, cfg({ deepseek: 'k' }))
    expect(r.toolCalls).toEqual([{ id: 'c1', name: 'day_summary', arguments: { a: 1 } }])
    expect(r.text).toBe('Un momento')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.deepseek.com/chat/completions')
    expect(JSON.parse(init.body).tools[0].function.name).toBe('day_summary')
  })

  it('falls back to OpenAI when DeepSeek fails', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('down', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: 'hola' } }] })))
    vi.stubGlobal('fetch', fetchMock)
    const r = await chatWithTools({ messages: [{ role: 'user', content: 'hola' }], tools: [] }, cfg({ deepseek: 'k', openai: 'o' }))
    expect(r).toEqual({ text: 'hola', toolCalls: [] })
  })

  it('throws LlmUnavailableError without providers', async () => {
    await expect(chatWithTools({ messages: [], tools: [] }, cfg({ gemini: 'g' }))).rejects.toBeInstanceOf(LlmUnavailableError)
  })
})
