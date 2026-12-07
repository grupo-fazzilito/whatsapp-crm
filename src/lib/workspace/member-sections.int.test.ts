// Agent sections against a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/workspace/member-sections.int.test.ts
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
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => ({ delivered: false })) }))

const pg = await pgTest()

describe.skipIf(!pg)('agent sections on PostgreSQL', async () => {
  const { requireWorkspace } = await import('@/lib/workspace/context')
  const members = await import('@/app/api/workspaces/members/route')
  const invitations = await import('@/app/api/workspaces/invitations/route')
  const { acceptInvitation, findPendingInvitation } = await import('@/lib/workspace/invitations')
  const { pickAssignee } = await import('@/lib/inbox/server')

  type Made = Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let a: Made
  const extra: string[] = []

  async function addUser(role: 'agent' | 'admin', sections: string[] | null) {
    const u = await pg!.prisma.users.create({ data: { email: `t-${crypto.randomUUID()}@test.local`, meta: {} } })
    extra.push(u.id)
    const m = await pg!.prisma.workspace_members.create({
      data: { workspace_id: a.workspaceId, user_id: u.id, role, status: 'active', ...(sections ? { sections } : {}) },
    })
    return { userId: u.id, email: u.email, memberId: m.id }
  }
  const signIn = (u: { userId: string; email: string }) => {
    state.user = { id: u.userId, email: u.email }
    state.cookie = a.workspaceId
  }
  const json = (method: string, body: unknown) =>
    new Request('http://local/x', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) as never

  beforeAll(async () => {
    a = await pg!.workspace()
  })
  afterAll(async () => {
    await pg!.cleanup(a)
    await pg!.prisma.users.deleteMany({ where: { id: { in: extra } } })
    await pg!.prisma.$disconnect()
  })

  it('an agent only reaches the API of their sections', async () => {
    const agent = await addUser('agent', ['orders'])
    signIn(agent)
    state.path = '/api/conversations/x'
    let g = await requireWorkspace('agent')
    expect(g.ok).toBe(false)
    if (!g.ok) expect(g.response.status).toBe(403)
    state.path = '/api/orders'
    g = await requireWorkspace('agent')
    expect(g.ok && g.ctx.sections).toEqual(['orders'])
    state.path = '/api/tags'
    expect((await requireWorkspace('agent')).ok).toBe(true)

    // Admins ignore any stored list.
    const admin = await addUser('admin', ['orders'])
    signIn(admin)
    state.path = '/api/conversations/x'
    g = await requireWorkspace('agent')
    expect(g.ok && g.ctx.sections).toBeNull()
  })

  it('an agent given a setting passes the admin check of that setting only', async () => {
    const plain = await addUser('agent', null)
    signIn(plain)
    state.path = '/api/whatsapp/templates'
    expect((await requireWorkspace('admin')).ok).toBe(false)

    const granted = await addUser('agent', ['inbox', 'templates', 'business_setup'])
    signIn(granted)
    state.path = '/api/whatsapp/templates/x/submit'
    expect((await requireWorkspace('admin')).ok).toBe(true)
    state.path = '/api/business/hours'
    expect((await requireWorkspace('admin')).ok).toBe(true)
    // Never members, billing or owner-only routes.
    state.path = '/api/workspaces/members'
    expect((await requireWorkspace('admin')).ok).toBe(false)
    state.path = '/api/billing/subscription'
    expect((await requireWorkspace('admin')).ok).toBe(false)
    state.path = '/api/whatsapp/templates'
    expect((await requireWorkspace('owner')).ok).toBe(false)
    // Granting a setting keeps the list (it is not "everything").
    signIn({ userId: a.userId, email: a.email })
    state.path = '/api/workspaces/members'
    const body = (await (await members.GET()).json()).members as { user_id: string; sections: unknown }[]
    expect(body.find((m) => m.user_id === granted.userId)?.sections).toEqual(['inbox', 'templates', 'business_setup'])
  })

  it('invitation carries the sections to the new member', async () => {
    signIn({ userId: a.userId, email: a.email })
    state.path = '/api/workspaces/invitations'
    const email = `inv-${crypto.randomUUID()}@test.local`
    expect((await invitations.POST(json('POST', { email, role: 'agent', sections: [] }))).status).toBe(400)
    expect((await invitations.POST(json('POST', { email, role: 'agent', sections: ['root'] }))).status).toBe(400)
    const res = await invitations.POST(json('POST', { email, role: 'agent', sections: ['inbox', 'orders'] }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.invitation.sections).toEqual(['inbox', 'orders'])

    const inv = await findPendingInvitation(body.link.split('/invite/')[1])
    expect(inv?.sections).toEqual(['inbox', 'orders'])
    const u = await pg!.prisma.users.create({ data: { email, meta: {} } })
    extra.push(u.id)
    await acceptInvitation(inv!, u.id)
    const m = await a.db.workspace_members.findFirst({ where: { user_id: u.id } })
    expect(m?.sections).toEqual(['inbox', 'orders'])

    // An admin invitation never stores a list.
    const res2 = await invitations.POST(json('POST', { email: `adm-${crypto.randomUUID()}@test.local`, role: 'admin', sections: ['inbox'] }))
    expect((await res2.json()).invitation.sections).toBeNull()
  })

  it('invitation carries the inbox scope to the new member', async () => {
    signIn({ userId: a.userId, email: a.email })
    state.path = '/api/workspaces/invitations'
    const email = `scope-${crypto.randomUUID()}@test.local`
    expect((await invitations.POST(json('POST', { email, role: 'agent', inbox_scope: 'mine' }))).status).toBe(400)
    const res = await invitations.POST(json('POST', { email, role: 'agent', inbox_scope: 'assigned' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.invitation.inbox_scope).toBe('assigned')

    const inv = await findPendingInvitation(body.link.split('/invite/')[1])
    expect(inv?.inbox_scope).toBe('assigned')
    const u = await pg!.prisma.users.create({ data: { email, meta: {} } })
    extra.push(u.id)
    await acceptInvitation(inv!, u.id)
    const m = await a.db.workspace_members.findFirst({ where: { user_id: u.id } })
    expect(m?.inbox_scope).toBe('assigned')

    // Admins always see every conversation.
    const res2 = await invitations.POST(json('POST', { email: `adm-${crypto.randomUUID()}@test.local`, role: 'admin', inbox_scope: 'teams' }))
    expect((await res2.json()).invitation.inbox_scope).toBe('all')
  })

  it('admins edit an agent sections; promoting clears them', async () => {
    const agent = await addUser('agent', null)
    signIn({ userId: a.userId, email: a.email })
    state.path = '/api/workspaces/members'
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, sections: [] }))).status).toBe(400)
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, sections: ['inbox'] }))).status).toBe(200)
    let row = await a.db.workspace_members.findFirst({ where: { id: agent.memberId } })
    expect(row?.sections).toEqual(['inbox'])

    const list = (await (await members.GET()).json()).members as { id: string; sections: unknown }[]
    expect(list.find((m) => m.id === agent.memberId)?.sections).toEqual(['inbox'])

    // null = everything again.
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, sections: null }))).status).toBe(200)
    row = await a.db.workspace_members.findFirst({ where: { id: agent.memberId } })
    expect(row?.sections).toBeNull()

    await members.PATCH(json('PATCH', { memberId: agent.memberId, sections: ['orders'] }))
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, role: 'admin' }))).status).toBe(200)
    row = await a.db.workspace_members.findFirst({ where: { id: agent.memberId } })
    expect(row?.sections).toBeNull()

    // Agents can't change anyone's sections.
    const other = await addUser('agent', null)
    signIn(other)
    expect((await members.PATCH(json('PATCH', { memberId: agent.memberId, sections: ['inbox'] }))).status).toBe(403)
  })

  it('chats are never auto-assigned to someone whose inbox is closed', async () => {
    // Everyone but one agent is closed to the inbox or unavailable.
    await a.db.workspace_members.updateMany({ where: {}, data: { available: false } })
    const closed = await addUser('agent', ['orders'])
    const open = await addUser('agent', ['inbox'])
    await a.db.workspace_members.updateMany({ where: { user_id: { in: [closed.userId, open.userId] } }, data: { available: true } })
    for (let i = 0; i < 3; i++) expect(await pickAssignee(a.workspaceId, null)).toBe(open.userId)
  })
})
