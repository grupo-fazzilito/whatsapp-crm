// Close reasons in the report, against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/reports/close-reasons
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('report close reasons', async () => {
  if (!pg) return
  const { buildReport } = await import('./service')
  const { resolveRange } = await import('./range')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('counts the reasons of the period’s resolves', async () => {
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    const resolve = async (reason: string | null) => {
      const { id } = await ws.db.conversations.create({
        data: { workspace_id: ws.workspaceId, contact_id: contact.id, status: 'closed', resolved_at: new Date(), resolved_by: ws.userId, close_reason: reason },
        select: { id: true },
      })
      await ws.db.conversation_events.create({ data: { workspace_id: ws.workspaceId, conversation_id: id, type: 'resolved', from_user: ws.userId, data: reason ? { reason } : {} } })
    }
    await resolve('Venta cerrada')
    await resolve('Venta cerrada')
    await resolve(null)
    const workspace = await pg.prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId } })
    const res = await buildReport({ workspace: workspace as never, userId: ws.userId, scope: 'workspace', range: resolveRange('today', 'America/Lima')!, channelId: null, agentId: null, teamId: null })
    if (!res.ok) throw new Error(res.error)
    expect(res.report.attention.closeReasons).toEqual([
      { reason: 'Venta cerrada', count: 2 },
      { reason: null, count: 1 },
    ])
  })
})
