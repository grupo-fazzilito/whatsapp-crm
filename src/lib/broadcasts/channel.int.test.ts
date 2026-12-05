// Which WhatsApp number a broadcast goes out from, against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/broadcasts/channel.int.test.ts
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))

const pg = await pgTest()

describe.skipIf(!pg)('broadcast channel', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { broadcastChannel } = await import('./channel')
  const ws = await workspace({ name: 'Dos números' })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  const main = await prisma.channels.create({
    data: { workspace_id: ws.workspaceId, type: 'whatsapp', name: 'Principal', external_id: `PN-A-${ws.workspaceId}`, created_at: new Date(Date.now() - 60_000) },
  })
  const second = await prisma.channels.create({
    data: { workspace_id: ws.workspaceId, type: 'whatsapp', name: 'Sucursal', external_id: `PN-B-${ws.workspaceId}` },
  })
  await prisma.message_templates.createMany({
    data: [
      { workspace_id: ws.workspaceId, channel_id: second.id, name: 'promo_sucursal', language: 'es', body_text: 'Hola', status: 'Approved' },
      { workspace_id: ws.workspaceId, name: 'sin_numero', language: 'es', body_text: 'Hola', status: 'Approved' },
    ],
  })

  it('sends through the number whose account owns the template', async () => {
    expect((await broadcastChannel(ws.workspaceId, { templateName: 'promo_sucursal', language: 'es' }))?.id).toBe(second.id)
  })

  it('uses the default number for a template with no number', async () => {
    expect((await broadcastChannel(ws.workspaceId, { templateName: 'sin_numero', language: 'es' }))?.id).toBe(main.id)
  })

  it('keeps an explicit channel_id', async () => {
    expect((await broadcastChannel(ws.workspaceId, { channelId: main.id, templateName: 'promo_sucursal', language: 'es' }))?.id).toBe(main.id)
  })
})
