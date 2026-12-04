// Marian chat history: private per person, 30 days.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/assistant/history
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'
import { chatTitle, retentionCutoff, sanitizeLines } from './history'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/workspace/context', () => ({ requireWorkspace: vi.fn() }))

describe('history helpers', () => {
  it('drops confirmation tokens and bad lines; titles by the first question', () => {
    const lines = sanitizeLines([
      { role: 'user', content: '  Resuelve   los chats de hoy ' },
      { role: 'assistant', content: '¿Confirmo?', pending: { token: 'secret' }, links: [{ label: 'PDF', url: 'https://evil', kind: 'pdf' }] },
      { role: 'system', content: 'x' },
    ])
    expect(lines).toEqual([{ role: 'user', content: '  Resuelve   los chats de hoy ' }, { role: 'assistant', content: '¿Confirmo?' }])
    expect(chatTitle(lines)).toBe('Resuelve los chats de hoy')
    expect(retentionCutoff(new Date('2026-12-31T00:00:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z')
  })
})

const pg = await pgTest()

describe.skipIf(!pg)('chat history routes', async () => {
  if (!pg) return
  const { requireWorkspace } = await import('@/lib/workspace/context')
  const list = await import('@/app/api/assistant/chats/route')
  const one = await import('@/app/api/assistant/chats/[id]/route')
  const ws = await pg.workspace()
  afterAll(() => pg.cleanup(ws))
  const other = await pg.prisma.users.create({ data: { email: `t-${crypto.randomUUID()}@test.local`, meta: {} } })
  const as = (userId: string) =>
    vi.mocked(requireWorkspace).mockResolvedValue({ ok: true, ctx: { user: { id: userId }, workspace: { id: ws.workspaceId }, role: 'agent', db: ws.db } } as never)
  const params = (id: string) => ({ params: Promise.resolve({ id }) })
  const put = (id: string, lines: unknown) => one.PUT(new Request('http://x', { method: 'PUT', body: JSON.stringify({ lines }) }), params(id))

  it('saves, lists, reopens and deletes my chats only; old ones disappear', async () => {
    as(ws.userId)
    const id = crypto.randomUUID()
    expect((await put(id, [{ role: 'user', content: 'Hola Marian' }, { role: 'assistant', content: 'Hola' }])).status).toBe(200)
    expect((await put(id, [{ role: 'user', content: 'Hola Marian' }])).status).toBe(200)
    const listed = (await (await list.GET()).json()) as { chats: { id: string; title: string }[] }
    expect(listed.chats).toEqual([expect.objectContaining({ id, title: 'Hola Marian' })])

    // Someone else can't read, overwrite or delete it.
    as(other.id)
    expect((await one.GET(new Request('http://x'), params(id))).status).toBe(404)
    expect((await put(id, [{ role: 'user', content: 'mío' }])).status).toBe(404)
    await one.DELETE(new Request('http://x'), params(id))
    expect((await (await list.GET()).json()).chats).toEqual([])

    // Older than 30 days: gone from the list and from reading.
    as(ws.userId)
    await pg.prisma.assistant_chats.update({ where: { id }, data: { updated_at: new Date(Date.now() - 31 * 86_400_000) } })
    expect((await (await list.GET()).json()).chats).toEqual([])
    expect((await one.GET(new Request('http://x'), params(id))).status).toBe(404)

    await pg.prisma.assistant_chats.update({ where: { id }, data: { updated_at: new Date() } })
    await one.DELETE(new Request('http://x'), params(id))
    expect(await pg.prisma.assistant_chats.count({ where: { id } })).toBe(0)
  })
})
