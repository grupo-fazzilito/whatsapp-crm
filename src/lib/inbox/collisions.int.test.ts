// Collisions against a real Postgres: the write lock on a chat someone else
// attends, asking for access, entering as an admin, and presence.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/collisions
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('conversation collisions', async () => {
  if (!pg) return
  const { writeStateById, requestAccess, decideAccess, setPresence, collisionSnapshot } = await import('./collisions')
  const ws = await pg.workspace() // owner
  const ana = await pg.workspace() // agent attending the chat
  const bea = await pg.workspace() // agent who wants in
  const db = ws.db
  const actor = (userId: string, role: 'owner' | 'agent') => ({ workspaceId: ws.workspaceId, locale: 'es', userId, role })
  const newConversation = async (assignee: string | null) => {
    const contact = await db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Cliente' }, select: { id: true } })
    return (await db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id, assigned_agent_id: assignee }, select: { id: true } })).id
  }

  beforeAll(async () => {
    await pg.prisma.workspace_members.createMany({
      data: [
        { workspace_id: ws.workspaceId, user_id: ana.userId, role: 'agent', status: 'active', available: true },
        { workspace_id: ws.workspaceId, user_id: bea.userId, role: 'agent', status: 'active', available: true },
      ],
    })
  })
  afterAll(async () => {
    await pg.cleanup(ws, ana, bea)
  })

  it('unassigned is free; assigned is mine for the assignee and locked for others', async () => {
    const free = await newConversation(null)
    expect(await writeStateById(db, free, bea.userId)).toBe('free')
    const c = await newConversation(ana.userId)
    expect(await writeStateById(db, c, ana.userId)).toBe('mine')
    expect(await writeStateById(db, c, bea.userId)).toBe('locked')
  })

  it('a request waits for the assignee, who lets it in; reassigning closes it', async () => {
    const c = await newConversation(ana.userId)
    const res = await requestAccess(db, actor(bea.userId, 'agent'), c, 'request')
    expect(res).toMatchObject({ ok: true, state: 'locked', status: 'pending' })
    const notes = await db.notifications.findMany({ where: { conversation_id: c }, select: { user_id: true, type: true } })
    expect(notes).toEqual([{ user_id: ana.userId, type: 'access' }])

    const snap = await collisionSnapshot(db, c, ana.userId, 'agent')
    expect(snap?.requests.map((r) => r.user_id)).toEqual([bea.userId])
    // Only the assignee decides.
    expect(await decideAccess(db, bea.userId, c, snap!.requests[0].id, true)).toEqual({ ok: false, error: 'forbidden' })
    expect(await decideAccess(db, ana.userId, c, snap!.requests[0].id, true)).toEqual({ ok: true, status: 'granted' })
    expect(await writeStateById(db, c, bea.userId)).toBe('granted')

    await db.conversations.update({ where: { id: c }, data: { assigned_agent_id: ws.userId } })
    expect(await writeStateById(db, c, bea.userId)).toBe('locked')
  })

  it('agents cannot enter without asking; the owner can, and the assignee is told', async () => {
    const c = await newConversation(ana.userId)
    expect(await requestAccess(db, actor(bea.userId, 'agent'), c, 'enter')).toEqual({ ok: false, error: 'forbidden' })
    expect(await requestAccess(db, actor(ws.userId, 'owner'), c, 'enter')).toMatchObject({ ok: true, state: 'granted', status: 'direct' })
    expect(await writeStateById(db, c, ws.userId)).toBe('granted')
    expect(await db.notifications.count({ where: { conversation_id: c, user_id: ana.userId, type: 'access' } })).toBe(1)
  })

  it('asking while the assignee is unavailable enters directly', async () => {
    const c = await newConversation(ana.userId)
    await pg.prisma.workspace_members.updateMany({ where: { workspace_id: ws.workspaceId, user_id: ana.userId }, data: { available: false } })
    try {
      expect(await requestAccess(db, actor(bea.userId, 'agent'), c, 'request')).toMatchObject({ ok: true, state: 'granted', status: 'direct' })
    } finally {
      await pg.prisma.workspace_members.updateMany({ where: { workspace_id: ws.workspaceId, user_id: ana.userId }, data: { available: true } })
    }
  })

  it('presence shows others viewing and typing, and goes when they leave', async () => {
    const c = await newConversation(null)
    expect(await setPresence(db, ws.workspaceId, c, bea.userId, 'typing')).toBe(true)
    expect(await setPresence(db, ws.workspaceId, c, ana.userId, 'viewing')).toBe(true)
    const snap = await collisionSnapshot(db, c, ana.userId, 'agent')
    expect(snap?.presence.map((p) => [p.user_id, p.state])).toEqual([[bea.userId, 'typing']])
    await setPresence(db, ws.workspaceId, c, bea.userId, 'left')
    expect((await collisionSnapshot(db, c, ana.userId, 'agent'))?.presence).toEqual([])
  })
})
