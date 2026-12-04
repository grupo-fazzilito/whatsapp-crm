// Auto-assignment by fewest open conversations against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/least-open
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('least open auto-assignment', async () => {
  if (!pg) return
  const { pickAssignee } = await import('./server')
  const ws = await pg.workspace()
  const ana = await pg.workspace()
  const luis = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws, ana, luis)
  })

  it('gives the chat to whoever has the fewest open conversations', async () => {
    await pg.prisma.workspace_members.updateMany({ where: { workspace_id: ws.workspaceId, user_id: ws.userId }, data: { available: false } })
    // Ana was assigned long ago (her turn by round robin) but has 3 open chats; Luis has 1.
    await pg.prisma.workspace_members.createMany({
      data: [
        { workspace_id: ws.workspaceId, user_id: ana.userId, role: 'agent', available: true, last_assigned_at: new Date('2026-01-01') },
        { workspace_id: ws.workspaceId, user_id: luis.userId, role: 'agent', available: true, last_assigned_at: new Date('2026-12-01') },
      ],
    })
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'C' }, select: { id: true } })
    const conv = (agent: string, status: string) => ({ workspace_id: ws.workspaceId, contact_id: contact.id, assigned_agent_id: agent, status })
    await ws.db.conversations.createMany({ data: [conv(ana.userId, 'open'), conv(ana.userId, 'pending'), conv(ana.userId, 'open'), conv(luis.userId, 'open'), conv(luis.userId, 'closed')] })

    expect(await pickAssignee(ws.workspaceId, null)).toBe(ana.userId)
    await ws.db.workspaces.update({ where: { id: ws.workspaceId }, data: { settings: { inbox: { auto_assign: 'least_open' } } } })
    expect(await pickAssignee(ws.workspaceId, null)).toBe(luis.userId)
  })
})
