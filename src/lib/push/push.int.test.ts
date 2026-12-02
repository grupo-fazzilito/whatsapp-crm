// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/push
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

const waitFor = async (pred: () => boolean, ms = 3000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (pred()) return true
    await new Promise((r) => setTimeout(r, 25))
  }
  return pred()
}

describe.skipIf(!pg)('push mirror on PostgreSQL', async () => {
  if (!pg) return
  const { prisma } = await import('@/lib/db/prisma')
  const a = await pg.workspace({ name: 'Push A' })
  const sent: { to: string; title: string; data?: Record<string, string> }[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).includes('exp.host')) {
      const batch = JSON.parse(String(init?.body)) as typeof sent
      sent.push(...batch)
      // The second token is "uninstalled".
      const data = batch.map((m) =>
        m.to.includes('gone') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: 'x' },
      )
      return new Response(JSON.stringify({ data }))
    }
    return realFetch(url, init)
  }) as typeof fetch
  afterAll(async () => {
    globalThis.fetch = realFetch
    await prisma.push_devices.deleteMany({ where: { user_id: a.userId } })
    await pg.cleanup(a)
  })

  it('every in-app notification also goes to the phones of its recipient', async () => {
    await prisma.push_devices.createMany({
      data: [
        { user_id: a.userId, token: 'ExponentPushToken[phone-one-123]', platform: 'ios' },
        { user_id: a.userId, token: 'ExponentPushToken[phone-gone-456]', platform: 'android' },
      ],
    })
    const orderId = '11111111-2222-3333-4444-555555555555'
    await a.db.notifications.createMany({
      data: [{ workspace_id: a.workspaceId, user_id: a.userId, type: 'order', title: 'Nuevo pedido #7', body: 'Ana · S/ 20.00', link: `/orders?order=${orderId}` }],
    })
    expect(await waitFor(() => sent.length === 2)).toBe(true)
    expect(sent[0]).toMatchObject({ title: 'Nuevo pedido #7', data: { orderId, type: 'order', workspaceId: a.workspaceId } })
    // The uninstalled phone is forgotten.
    expect(await waitFor(() => false, 300)).toBe(false)
    const left = await prisma.push_devices.findMany({ where: { user_id: a.userId } })
    expect(left.map((d) => d.token)).toEqual(['ExponentPushToken[phone-one-123]'])
  })
})
