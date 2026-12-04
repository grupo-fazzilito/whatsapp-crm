// Inbox scope per agent and «Continuar desde» against a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/inbox-scope.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const state = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, cookie: null as string | null }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
  headers: async () => new Headers({}),
}))
vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => (state.user ? { ...state.user, name: '', emailVerified: true, impersonatedBy: null } : null),
}))
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => ({ delivered: false })) }))

const pg = await pgTest()

describe.skipIf(!pg)('inbox scope on PostgreSQL', async () => {
  const list = await import('@/app/api/inbox/conversations/route')
  const unread = await import('@/app/api/inbox/unread/route')
  const messages = await import('@/app/api/inbox/conversations/[id]/messages/route')
  const events = await import('@/app/api/inbox/conversations/[id]/events/route')
  const read = await import('@/app/api/inbox/conversations/[id]/read/route')
  const patch = await import('@/app/api/conversations/[id]/route')
  const notes = await import('@/app/api/conversations/[id]/notes/route')
  const contactConv = await import('@/app/api/crm/contacts/[id]/conversation/route')
  const send = await import('@/app/api/whatsapp/send/route')
  const members = await import('@/app/api/workspaces/members/route')
  const cont = await import('@/app/api/conversations/[id]/continue/route')
  const { inboundRecipients } = await import('@/lib/push/server')
  const { runAsMcpActor } = await import('@/lib/mcp/actor')
  const publicConversations = await import('@/lib/public-api/conversations')
  const { resolveInboxAccess } = await import('@/lib/inbox/access')

  type Made = Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let a: Made
  const extra: string[] = []
  let teamId: string
  let contactId: string
  const conv: Record<'mine' | 'other' | 'team' | 'free', string> = { mine: '', other: '', team: '', free: '' }

  async function addUser(role: 'agent' | 'admin', inbox_scope: 'all' | 'assigned' | 'teams') {
    const u = await pg!.prisma.users.create({ data: { email: `t-${crypto.randomUUID()}@test.local`, meta: {} } })
    extra.push(u.id)
    const m = await pg!.prisma.workspace_members.create({ data: { workspace_id: a.workspaceId, user_id: u.id, role, status: 'active', inbox_scope } })
    return { userId: u.id, email: u.email, memberId: m.id }
  }
  const signIn = (u: { userId: string; email: string }) => {
    state.user = { id: u.userId, email: u.email }
    state.cookie = a.workspaceId
  }
  const json = (method: string, body: unknown) =>
    new Request('http://local/x', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) as never
  const params = (id: string) => ({ params: Promise.resolve({ id }) })
  const get = (url = 'http://local/x') => new Request(url) as never

  let agent: Awaited<ReturnType<typeof addUser>>
  let teamAgent: Awaited<ReturnType<typeof addUser>>
  let other: Awaited<ReturnType<typeof addUser>>

  beforeAll(async () => {
    a = await pg!.workspace()
    agent = await addUser('agent', 'assigned')
    teamAgent = await addUser('agent', 'teams')
    other = await addUser('agent', 'all')
    const team = await a.db.teams.create({ data: { workspace_id: a.workspaceId, name: 'Ventas' } })
    teamId = team.id
    await a.db.team_members.create({ data: { workspace_id: a.workspaceId, team_id: teamId, user_id: teamAgent.userId } })
    await a.db.team_members.create({ data: { workspace_id: a.workspaceId, team_id: teamId, user_id: agent.userId } })
    const contact = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'Ana', phone: '+51999000111' } })
    contactId = contact.id
    const mk = async (data: { assigned_agent_id?: string; team_id?: string }, at: number) =>
      (await a.db.conversations.create({ data: { workspace_id: a.workspaceId, contact_id: contactId, last_message_at: new Date(Date.now() - at), ...data } })).id
    conv.mine = await mk({ assigned_agent_id: agent.userId }, 1000)
    conv.other = await mk({ assigned_agent_id: other.userId }, 2000)
    conv.team = await mk({ team_id: teamId }, 3000)
    conv.free = await mk({}, 500)
    for (const id of Object.values(conv)) {
      await a.db.messages.create({ data: { workspace_id: a.workspaceId, conversation_id: id, sender_type: 'customer', content_text: 'hola' } })
    }
  })
  afterAll(async () => {
    await pg!.cleanup(a)
    await pg!.prisma.users.deleteMany({ where: { id: { in: extra } } })
    await pg!.prisma.$disconnect()
  })

  const listedIds = async () => ((await (await list.GET(get())).json()).conversations as { id: string }[]).map((c) => c.id)

  it('«solo asignadas»: lists and counts only their conversations', async () => {
    signIn(agent)
    expect(await listedIds()).toEqual([conv.mine])
    const counts = (await (await unread.GET()).json()).conversations as { id: string }[]
    expect(counts.map((c) => c.id)).toEqual([conv.mine])
  })

  it('«solo asignadas»: cannot read or act on another conversation by id', async () => {
    signIn(agent)
    expect((await (await list.GET(get(`http://local/x?id=${conv.other}`))).json()).conversations).toEqual([])
    expect((await (await messages.GET(get(), params(conv.other))).json()).messages).toEqual([])
    expect((await (await messages.GET(get(), params(conv.mine))).json()).messages).toHaveLength(1)
    expect((await (await events.GET(get(), params(conv.other))).json()).events).toEqual([])
    expect((await read.POST(get(), params(conv.other))).status).toBe(404)
    expect((await patch.PATCH(json('PATCH', { status: 'closed' }), params(conv.other))).status).toBe(404)
    expect((await notes.POST(json('POST', { text: 'psst' }), params(conv.other))).status).toBe(404)
    expect((await send.POST(json('POST', { conversation_id: conv.other, message_type: 'text', content_text: 'hi' }) as never)).status).toBe(404)
    // Contact history: the latest chat they may open.
    expect((await (await contactConv.GET(get(), params(contactId))).json()).id).toBe(conv.mine)
    // Nothing changed behind their back.
    const row = await a.db.conversations.findFirst({ where: { id: conv.other }, select: { status: true } })
    expect(row?.status).toBe('open')
  })

  it('«sus grupos»: team conversations plus their own', async () => {
    signIn(teamAgent)
    expect((await listedIds()).sort()).toEqual([conv.team].sort())
    await a.db.conversations.updateMany({ where: { id: conv.free }, data: { assigned_agent_id: teamAgent.userId } })
    expect((await listedIds()).sort()).toEqual([conv.free, conv.team].sort())
    await a.db.conversations.updateMany({ where: { id: conv.free }, data: { assigned_agent_id: null } })
  })

  it('admins and «todas» see everything, whatever is stored', async () => {
    signIn(other)
    expect((await listedIds()).sort()).toEqual(Object.values(conv).sort())
    const admin = await addUser('admin', 'assigned')
    signIn(admin)
    expect((await listedIds()).sort()).toEqual(Object.values(conv).sort())
  })

  it('admins set the scope per member; invalid values are refused', async () => {
    signIn({ userId: a.userId, email: a.email })
    expect((await members.PATCH(json('PATCH', { memberId: other.memberId, inbox_scope: 'nope' }))).status).toBe(400)
    expect((await members.PATCH(json('PATCH', { memberId: other.memberId, inbox_scope: 'teams' }))).status).toBe(200)
    const listed = (await (await members.GET()).json()).members as { id: string; inbox_scope: string }[]
    expect(listed.find((m) => m.id === other.memberId)?.inbox_scope).toBe('teams')
    signIn(other) // no team: only the chat assigned to them
    expect(await listedIds()).toEqual([conv.other])
    signIn({ userId: a.userId, email: a.email })
    await members.PATCH(json('PATCH', { memberId: other.memberId, inbox_scope: 'all' }))
  })

  it('new-message notifications skip members whose inbox does not show the chat', async () => {
    const free = await inboundRecipients(a.workspaceId, conv.free)
    expect(free).toContain(other.userId)
    expect(free).not.toContain(agent.userId)
    expect(free).not.toContain(teamAgent.userId)
    const team = await inboundRecipients(a.workspaceId, conv.team)
    expect(team).toEqual([teamAgent.userId])
  })

  it('the realtime stream only carries their conversations', async () => {
    const { subscribe } = await import('@/lib/realtime/hub')
    const got: { table: string; eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }[] = []
    const off = await subscribe({ workspaceId: a.workspaceId, userId: agent.userId, send: (c) => got.push(c as never) })
    try {
      await a.db.messages.create({ data: { workspace_id: a.workspaceId, conversation_id: conv.other, sender_type: 'customer', content_text: 'secret' } })
      await a.db.messages.create({ data: { workspace_id: a.workspaceId, conversation_id: conv.mine, sender_type: 'customer', content_text: 'ok' } })
      const end = Date.now() + 5000
      while (Date.now() < end && !got.some((c) => c.table === 'messages')) await new Promise((r) => setTimeout(r, 50))
      await new Promise((r) => setTimeout(r, 300))
      const msgs = got.filter((c) => c.table === 'messages').map((c) => c.new.conversation_id)
      expect(msgs).toContain(conv.mine)
      expect(msgs).not.toContain(conv.other)
      // A conversation of theirs given to someone else leaves their list.
      got.length = 0
      await a.db.conversations.updateMany({ where: { id: conv.mine }, data: { assigned_agent_id: other.userId } })
      const end2 = Date.now() + 5000
      while (Date.now() < end2 && !got.some((c) => c.table === 'conversations')) await new Promise((r) => setTimeout(r, 50))
      expect(got.find((c) => c.table === 'conversations')).toMatchObject({ eventType: 'DELETE', old: { id: conv.mine } })
    } finally {
      off()
      await a.db.conversations.updateMany({ where: { id: conv.mine }, data: { assigned_agent_id: agent.userId } })
    }
  })

  it('the MCP connector acting as the agent sees the same', async () => {
    const workspace = (await pg!.prisma.workspaces.findUnique({ where: { id: a.workspaceId } })) as never
    const actor = {
      user: { id: agent.userId, email: agent.email, name: '', emailVerified: true, impersonatedBy: null },
      workspace,
      role: 'agent' as const,
      sections: null,
      inbox: await resolveInboxAccess(a.workspaceId, agent.userId, 'agent', 'assigned'),
      contactData: true,
    }
    await runAsMcpActor(actor, async () => {
      await expect(publicConversations.getConversation(a.workspaceId, conv.other)).rejects.toThrow()
      expect((await publicConversations.getConversation(a.workspaceId, conv.mine)).id).toBe(conv.mine)
      const page = await publicConversations.listConversations(a.workspaceId, new URL('http://local/x'))
      expect(page.data.map((c) => c.id)).toEqual([conv.mine])
    })
  })

  it('«Continuar desde»: a chat on a disconnected number moves to the connected one', async () => {
    const old = await a.db.channels.create({ data: { workspace_id: a.workspaceId, type: 'whatsapp', name: 'Viejo', external_id: `old-${crypto.randomUUID()}`, status: 'disconnected' } })
    const live = await a.db.channels.create({
      data: { workspace_id: a.workspaceId, type: 'whatsapp', name: 'Nuevo', display_handle: '+51 999 111 222', external_id: `new-${crypto.randomUUID()}`, status: 'connected' },
    })
    await a.db.conversations.updateMany({ where: { id: conv.mine }, data: { channel_id: old.id, team_id: teamId, priority: 'high' } })
    signIn(agent)
    const opts = await (await cont.GET(get(), params(conv.mine))).json()
    expect(opts.stuck).toBe(true)
    expect(opts.options).toEqual([{ channel_id: live.id, name: 'Nuevo', display_handle: '+51 999 111 222', conversation_id: null, taken: false }])

    const res = await cont.POST(json('POST', { channel_id: live.id }), params(conv.mine))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.window_open).toBe(false)
    expect(body.conversation_id).not.toBe(conv.mine)
    const created = await a.db.conversations.findFirst({ where: { id: body.conversation_id } })
    expect(created).toMatchObject({ channel_id: live.id, contact_id: contactId, assigned_agent_id: agent.userId, team_id: teamId, priority: 'high' })
    // Visible to them, and the old chat now links to it.
    expect(await listedIds()).toContain(body.conversation_id)
    const again = await (await cont.GET(get(), params(conv.mine))).json()
    expect(again.options[0].conversation_id).toBe(body.conversation_id)
    // Same answer the second time (no duplicate chat).
    expect((await (await cont.POST(json('POST', { channel_id: live.id }), params(conv.mine))).json()).conversation_id).toBe(body.conversation_id)
    // A chat on a connected number is not stuck.
    expect((await (await cont.GET(get(), params(body.conversation_id))).json()).stuck).toBe(false)
    // Another member's chat on that number: not theirs to open.
    await a.db.conversations.updateMany({ where: { id: body.conversation_id }, data: { assigned_agent_id: other.userId, team_id: null } })
    expect((await cont.POST(json('POST', { channel_id: live.id }), params(conv.mine))).status).toBe(403)
  })
})
