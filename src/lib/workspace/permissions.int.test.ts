// Who may do what (tags, Grupos de atención settings, simulator, deactivating members) on a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/workspace/permissions.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const state = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, path: null as string | null, cookie: null as string | null }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
  headers: async () => new Headers(state.path ? { 'x-pathname': state.path } : {}),
}))
vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => (state.user ? { ...state.user, name: '', emailVerified: true, impersonatedBy: null } : null),
}))

const pg = await pgTest()

describe.skipIf(!pg)('permissions on PostgreSQL', async () => {
  const { getWorkspaceContext } = await import('@/lib/workspace/context')
  const tags = await import('@/app/api/tags/route')
  const tag = await import('@/app/api/tags/[id]/route')
  const chatTags = await import('@/app/api/conversations/[id]/tags/route')
  const closeReasons = await import('@/app/api/inbox/close-reasons/route')
  const csat = await import('@/app/api/inbox/csat/route')
  const autoClose = await import('@/app/api/inbox/auto-close/route')
  const simulate = await import('@/app/api/whatsapp/simulate-incoming/route')
  const members = await import('@/app/api/workspaces/members/route')

  type Made = Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  type User = { userId: string; email: string; memberId: string }
  let a: Made
  let owner: User
  const extra: string[] = []

  async function addUser(role: 'agent' | 'admin' | 'owner', sections: string[] | null): Promise<User> {
    const u = await pg!.prisma.users.create({ data: { email: `t-${crypto.randomUUID()}@test.local`, meta: {} } })
    extra.push(u.id)
    const m = await pg!.prisma.workspace_members.create({
      data: { workspace_id: a.workspaceId, user_id: u.id, role, status: 'active', ...(sections ? { sections } : {}) },
    })
    return { userId: u.id, email: u.email, memberId: m.id }
  }
  const as = (u: { userId: string; email: string }, path: string) => {
    state.user = { id: u.userId, email: u.email }
    state.cookie = a.workspaceId
    state.path = path
  }
  const json = (method: string, body?: unknown) =>
    new Request('http://local/x', { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }) as never
  const params = (id: string) => ({ params: Promise.resolve({ id }) })

  beforeAll(async () => {
    a = await pg!.workspace()
    const m = await pg!.prisma.workspace_members.findFirstOrThrow({ where: { user_id: a.userId, workspace_id: a.workspaceId } })
    owner = { userId: a.userId, email: a.email, memberId: m.id }
  })
  afterAll(async () => {
    await pg!.cleanup(a)
    await pg!.prisma.users.deleteMany({ where: { id: { in: extra } } })
    await pg!.prisma.$disconnect()
  })

  it('tags: owners, admins and agents with «Etiquetas» create, rename and delete; others only apply', async () => {
    const plain = await addUser('agent', null)
    const tagger = await addUser('agent', ['inbox', 'tags'])
    const admin = await addUser('admin', null)

    as(plain, '/api/tags')
    let res = await tags.POST(json('POST', { name: 'Plain' }))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/Etiquetas/)

    as(tagger, '/api/tags')
    res = await tags.POST(json('POST', { name: 'Del agente' }))
    expect(res.status).toBe(200)
    const created = (await res.json()).tag as { id: string }
    as(admin, '/api/tags')
    expect((await tags.POST(json('POST', { name: 'Del admin' }))).status).toBe(200)

    as(plain, `/api/tags/${created.id}`)
    expect((await tag.PATCH(json('PATCH', { name: 'X' }), params(created.id))).status).toBe(403)
    expect((await tag.DELETE(json('DELETE'), params(created.id))).status).toBe(403)
    as(tagger, `/api/tags/${created.id}`)
    expect((await tag.PATCH(json('PATCH', { name: 'Renombrada' }), params(created.id))).status).toBe(200)

    // From a chat: an agent without the permission applies existing tags (also by name), never creates.
    const contact = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'Ana' } })
    const conv = await a.db.conversations.create({ data: { workspace_id: a.workspaceId, contact_id: contact.id } })
    as(plain, `/api/conversations/${conv.id}/tags`)
    expect((await chatTags.POST(json('POST', { tag_id: created.id }), params(conv.id))).status).toBe(200)
    expect((await chatTags.POST(json('POST', { name: 'renombrada' }), params(conv.id))).status).toBe(200)
    res = await chatTags.POST(json('POST', { name: 'Nueva desde chat' }), params(conv.id))
    expect(res.status).toBe(403)
    expect(await a.db.tags.count({ where: { name: 'Nueva desde chat' } })).toBe(0)
    as(tagger, `/api/conversations/${conv.id}/tags`)
    expect((await chatTags.POST(json('POST', { name: 'Nueva desde chat' }), params(conv.id))).status).toBe(200)
    expect(await a.db.tags.count({ where: { name: 'Nueva desde chat' } })).toBe(1)

    as(tagger, `/api/tags/${created.id}`)
    expect((await tag.DELETE(json('DELETE'), params(created.id))).status).toBe(200)
  })

  it('Grupos de atención: agents with «Grupos» save close reasons, CSAT and auto-close', async () => {
    const plain = await addUser('agent', null)
    const grouper = await addUser('agent', ['inbox', 'teams'])

    as(plain, '/api/inbox/close-reasons')
    expect((await closeReasons.PUT(json('PUT', { reasons: ['Vendido'] }))).status).toBe(403)
    as(plain, '/api/inbox/csat')
    expect((await csat.PUT(json('PUT', { enabled: true }))).status).toBe(403)
    as(plain, '/api/inbox/auto-close')
    expect((await autoClose.PUT(json('PUT', { hours: 24 }))).status).toBe(403)

    as(grouper, '/api/inbox/close-reasons')
    expect((await closeReasons.PUT(json('PUT', { reasons: ['Vendido'] }))).status).toBe(200)
    as(grouper, '/api/inbox/csat')
    expect((await csat.PUT(json('PUT', { enabled: true }))).status).toBe(200)
    as(grouper, '/api/inbox/auto-close')
    expect((await autoClose.PUT(json('PUT', { hours: 24 }))).status).toBe(200)
  })

  it('«Simular cliente» is for owners and admins only', async () => {
    const agent = await addUser('agent', null)
    as(agent, '/api/whatsapp/simulate-incoming')
    expect((await simulate.POST(json('POST', { conversationId: crypto.randomUUID(), messageText: 'hola' }))).status).toBe(403)
    as(owner, '/api/whatsapp/simulate-incoming')
    // Passes the guard (then 404: no such conversation).
    expect((await simulate.POST(json('POST', { conversationId: crypto.randomUUID(), messageText: 'hola' }))).status).toBe(404)
  })

  it('deactivating a member: loses access, open chats unassigned, closed ones kept; reactivating restores', async () => {
    const agent = await addUser('agent', null)
    const admin = await addUser('admin', null)
    const contact = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'Luis' } })
    const open = await a.db.conversations.create({ data: { workspace_id: a.workspaceId, contact_id: contact.id, assigned_agent_id: agent.userId } })
    const closed = await a.db.conversations.create({
      data: { workspace_id: a.workspaceId, contact_id: contact.id, assigned_agent_id: agent.userId, status: 'closed' },
    })

    // Nobody deactivates themselves; admins can't touch owners.
    as(admin, '/api/workspaces/members')
    const res = await members.PATCH(json('PATCH', { memberId: admin.memberId, status: 'disabled' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/desactivarte/)
    expect((await members.PATCH(json('PATCH', { memberId: owner.memberId, status: 'disabled' }))).status).toBe(403)

    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, status: 'disabled' }))).status).toBe(200)
    expect((await a.db.conversations.findFirst({ where: { id: open.id } }))?.assigned_agent_id).toBeNull()
    expect((await a.db.conversations.findFirst({ where: { id: closed.id } }))?.assigned_agent_id).toBe(agent.userId)

    as(agent, '/api/conversations')
    // (Test users also own a workspace of their own: they land there, never in this one.)
    expect((await getWorkspaceContext())?.workspace.id).not.toBe(a.workspaceId)

    as(admin, '/api/workspaces/members')
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, status: 'active' }))).status).toBe(200)
    as(agent, '/api/conversations')
    expect((await getWorkspaceContext())?.workspace.id).toBe(a.workspaceId)

    // An owner may deactivate another owner.
    const owner2 = await addUser('owner', null)
    as(owner2, '/api/workspaces/members')
    expect((await members.PATCH(json('PATCH', { memberId: owner.memberId, status: 'disabled' }))).status).toBe(200)
    as(owner, '/api/conversations')
    // (Test users also own a workspace of their own: they land there, never in this one.)
    expect((await getWorkspaceContext())?.workspace.id).not.toBe(a.workspaceId)
    await pg!.prisma.workspace_members.updateMany({ where: { id: owner.memberId }, data: { status: 'active' } })
  })
})
