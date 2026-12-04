// A paused channel takes nothing in and sends nothing out.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/messaging/channel-pause
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const send = vi.fn(async () => ({ externalId: 'ext-1', recipient: 'IGSID9' }))
vi.mock('@/lib/channels', async (orig) => {
  const real = (await orig()) as Record<string, unknown>
  return { ...real, getAdapter: () => ({ send }) }
})
const pg = await pgTest()

describe.skipIf(!pg)('paused channel', async () => {
  if (!pg) return
  const { isPaused } = await import('@/lib/channels/store')
  const { sendMessage } = await import('./send')
  const ws = await pg.workspace()
  const W = ws.workspaceId
  afterAll(() => pg.cleanup(ws))

  it('only "disconnected" counts as paused', () => {
    expect(isPaused({ status: 'disconnected' })).toBe(true)
    expect(isPaused({ status: 'connected' })).toBe(false)
    expect(isPaused({ status: 'error' })).toBe(false)
  })

  it('does not send from the inbox while paused, and sends again once resumed', async () => {
    const ig = await ws.db.channels.create({ data: { workspace_id: W, type: 'instagram', name: '@tienda', external_id: 'IGP1', status: 'disconnected', status_detail: 'paused' } })
    const contact = await ws.db.contacts.create({ data: { workspace_id: W, name: 'Rosa' } })
    await ws.db.contact_identities.create({ data: { workspace_id: W, contact_id: contact.id, channel_type: 'instagram', external_id: 'IGSID9' } })
    const conv = await ws.db.conversations.create({ data: { workspace_id: W, contact_id: contact.id, channel_id: ig.id } })

    const paused = await sendMessage({ workspaceId: W, conversationId: conv.id, content: { type: 'text', text: 'hola' }, sender: { type: 'agent' } })
    expect(paused.status).toBe('failed')
    expect(send).not.toHaveBeenCalled()

    await ws.db.channels.updateMany({ where: { id: ig.id }, data: { status: 'connected', status_detail: null } })
    const resumed = await sendMessage({ workspaceId: W, conversationId: conv.id, content: { type: 'text', text: 'hola' }, sender: { type: 'agent' } })
    expect(resumed.status).toBe('sent')
    expect(send).toHaveBeenCalledTimes(1)
  })
})
