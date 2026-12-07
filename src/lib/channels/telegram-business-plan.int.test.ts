// Telegram Business on the free plan: the personal account is a second
// Telegram account, so it's blocked, and the business finds out.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/channels/telegram-business-plan.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('Telegram Business on the free plan', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { applyBusinessConnection } = await import('./telegram-server')
  const { findChannelByExternalId } = await import('./store')
  let ws: Awaited<ReturnType<typeof workspace>>
  const botId = String(Date.now()).slice(-10)
  const conn = {
    id: 'bizconn1',
    user: { id: 777, is_bot: false, first_name: 'Ana', username: 'ana_shop' },
    user_chat_id: 777,
    date: 0,
    rights: { can_reply: true },
    is_enabled: true,
  }
  const bot = async () => (await findChannelByExternalId('telegram', botId))!
  const blocked = async () => ((await prisma.channels.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_id: botId } })).settings as Record<string, unknown>).business_blocked
  const notes = () => prisma.notifications.count({ where: { workspace_id: ws.workspaceId, type: 'billing' } })

  beforeAll(async () => {
    ws = await workspace({ name: 'TG Biz' })
    await prisma.channels.create({ data: { workspace_id: ws.workspaceId, type: 'telegram', name: 'Bot', external_id: botId, status: 'connected', settings: { username: 'shop_bot' } } })
  })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('blocks the personal account, records it on the bot and tells the admins once', async () => {
    await applyBusinessConnection(await bot(), conn as never)
    expect(await findChannelByExternalId('telegram', `${botId}:${conn.id}`)).toBeNull()
    expect(await blocked()).toMatchObject({ connection_id: conn.id, username: 'ana_shop', owner_name: 'Ana' })
    expect(await notes()).toBe(1)
    // Every later message retries the connection: no new notice.
    await applyBusinessConnection(await bot(), conn as never)
    expect(await notes()).toBe(1)
  })

  it('removing the bot in Telegram clears the notice', async () => {
    await applyBusinessConnection(await bot(), { ...conn, is_enabled: false } as never)
    expect(await blocked()).toBeUndefined()
  })

  it('with unlimited accounts the channel is created and the notice cleared', async () => {
    await applyBusinessConnection(await bot(), conn as never)
    expect(await blocked()).toBeTruthy()
    await prisma.workspaces.update({ where: { id: ws.workspaceId }, data: { unlimited_accounts: true } })
    await applyBusinessConnection(await bot(), conn as never)
    expect(await findChannelByExternalId('telegram', `${botId}:${conn.id}`)).not.toBeNull()
    expect(await blocked()).toBeUndefined()
  })
})
