import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const chat = vi.fn()
vi.mock('@/lib/ai/llm-tools', () => ({ chatWithTools: (...a: unknown[]) => chat(...a) }))
vi.mock('./tools', () => ({
  collectTools: vi.fn(),
  toolSpecs: (tools: { name: string }[]) => tools.map((t) => ({ name: t.name, description: '', parameters: {} })),
}))
process.env.BETTER_AUTH_SECRET = 'test-secret'

const { runAssistant, MAX_STEPS } = await import('./engine')
const { verifyPending, signPending } = await import('./pending')

const actor = {
  user: { id: 'u1', email: 'a@b.c', name: 'Ana', emailVerified: true, impersonatedBy: null },
  workspace: { id: 'w1', name: 'Tienda', industry: 'retail', currency: 'PEN', timezone: 'America/Lima' },
  role: 'owner',
  sections: null,
  inbox: { scope: 'all' },
} as never

const read = { name: 'day_summary', title: 'Day', description: '', parameters: {}, write: false, run: vi.fn(async () => '{"today":{"orders":3}}') }
const pdf = { name: 'day_report_pdf', title: 'PDF', description: '', parameters: {}, write: false, run: vi.fn(async () => '{"ok":true,"url":"/api/reports/exports/x"}') }
const write = { name: 'create_task', title: 'Create a task', description: '', parameters: {}, write: true, run: vi.fn(async () => 'ok') }
const tools = [read, pdf, write]
const call = (name: string, args = {}) => ({ id: `c-${name}`, name, arguments: args })

beforeEach(() => {
  chat.mockReset()
  for (const t of tools) t.run.mockClear()
})

describe('runAssistant', () => {
  it('runs a read tool, then answers', async () => {
    chat.mockResolvedValueOnce({ text: '', toolCalls: [call('day_summary')] }).mockResolvedValueOnce({ text: 'Hoy llevas **3 pedidos** 🎉', toolCalls: [] })
    const r = await runAssistant({ actor, locale: 'es', history: [{ role: 'user', content: '¿Cómo va mi día?' }], tools })
    expect(r).toEqual({ reply: 'Hoy llevas **3 pedidos** 🎉', pending: null, links: [] })
    expect(read.run).toHaveBeenCalledTimes(1)
    const second = chat.mock.calls[1][0].messages
    expect(second.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'c-day_summary', content: '{"today":{"orders":3}}' })
  })

  it('a change comes back pending and does not run', async () => {
    chat.mockResolvedValueOnce({ text: '¡Listo, ya la creé!', toolCalls: [call('create_task', { title: 'Llamar a Ana' })] })
    const r = await runAssistant({ actor, locale: 'es', history: [{ role: 'user', content: 'Crea una tarea' }], tools })
    expect(write.run).not.toHaveBeenCalled()
    expect(r.pending).toMatchObject({ count: 1, summary: 'Create a task — title: Llamar a Ana' })
    // Never the model's «done» before the person confirms.
    expect(r.reply).toBe('¿Confirmo esto?')
    expect(verifyPending(r.pending!.token, 'u1', 'w1')).toEqual([{ tool: 'create_task', args: { title: 'Llamar a Ana' } }])
  })

  it('several changes asked at once are confirmed together', async () => {
    chat.mockResolvedValueOnce({ text: 'Resolví las 3', toolCalls: ['a', 'b', 'c'].map((id) => ({ id: `c-${id}`, name: 'create_task', arguments: { title: id } })) })
    const r = await runAssistant({ actor, locale: 'es', history: [{ role: 'user', content: 'Resuelve las 3' }], tools })
    expect(write.run).not.toHaveBeenCalled()
    expect(r.reply).toBe('Son 3 cambios. ¿Los confirmo todos?')
    expect(r.pending).toMatchObject({ count: 3, summary: 'Create a task — title: a\nCreate a task — title: b\nCreate a task — title: c' })
    expect(verifyPending(r.pending!.token, 'u1', 'w1')).toHaveLength(3)
  })

  it('the PDF tool adds a download link', async () => {
    chat.mockResolvedValueOnce({ text: '', toolCalls: [call('day_report_pdf')] }).mockResolvedValueOnce({ text: 'Aquí tienes tu reporte', toolCalls: [] })
    const r = await runAssistant({ actor, locale: 'es', history: [{ role: 'user', content: 'PDF' }], tools })
    expect(r.links).toEqual([{ label: 'Descargar reporte en PDF', url: '/api/reports/exports/x', kind: 'pdf' }])
  })

  it('stops after the step limit and answers without tools', async () => {
    chat.mockImplementation(async (req: { tools: unknown[] }) => (req.tools.length ? { text: '', toolCalls: [call('day_summary')] } : { text: 'Esto es lo que encontré', toolCalls: [] }))
    const r = await runAssistant({ actor, locale: 'es', history: [{ role: 'user', content: 'x' }], tools })
    expect(read.run).toHaveBeenCalledTimes(MAX_STEPS)
    expect(r.reply).toBe('Esto es lo que encontré')
  })
})

describe('pending tokens', () => {
  it('reject another person, another business, a tampered or expired token', () => {
    const token = signPending({ actions: [{ tool: 'create_task', args: { title: 'x' } }], userId: 'u1', workspaceId: 'w1' })
    expect(verifyPending(token, 'u2', 'w1')).toBeNull()
    expect(verifyPending(token, 'u1', 'w2')).toBeNull()
    const [p, mac] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ actions: [{ tool: 'delete_all', args: {} }], userId: 'u1', workspaceId: 'w1', exp: Date.now() + 1e6 })).toString('base64url')
    expect(verifyPending(`${forged}.${mac}`, 'u1', 'w1')).toBeNull()
    expect(verifyPending(`${p}.${mac}`, 'u1', 'w1', Date.now() + 11 * 60_000)).toBeNull()
  })
})
