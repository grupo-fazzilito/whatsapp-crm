// Chat checkout on a real PostgreSQL: a request typed while the address is
// asked goes to the AI agent, and "Confirm" on an outdated review shows the
// new one instead of placing the order.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/orders/chat-checkout
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'
import type { Workspace } from '@/lib/workspace/types'

vi.mock('server-only', () => ({}))
const sent: { type: string; text?: string }[] = []
vi.mock('@/lib/messaging/send', () => ({ sendMessage: vi.fn(async (m: { content: { type: string; text?: string } }) => void sent.push(m.content)) }))
vi.mock('@/lib/ai/context', () => ({ invalidateBusinessContext: vi.fn() }))
vi.mock('@/lib/channels/telegram-phone', () => ({ askTelegramPhone: vi.fn() }))

const pg = await pgTest()
const chat = pg ? await import('./chat') : null
const svc = pg ? await import('./service') : null

describe.skipIf(!pg)('chat checkout', () => {
  let made: Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let ctx: import('./chat').CommerceCtx
  let productId = ''

  beforeAll(async () => {
    made = await pg!.workspace()
    await pg!.prisma.workspaces.update({
      where: { id: made.workspaceId },
      data: { currency: 'PEN', industry: 'retail', settings: { orders: { fulfillment: ['delivery'] }, modules: { orders: true, products: true } } },
    })
    const ws = (await pg!.prisma.workspaces.findUniqueOrThrow({ where: { id: made.workspaceId } })) as unknown as Workspace
    const p = await made.db.products.create({ data: { workspace_id: made.workspaceId, name: 'Polera', price: 30, is_active: true } })
    productId = p.id
    const contact = await made.db.contacts.create({ data: { workspace_id: made.workspaceId, name: 'Ana Torres', phone: '+51999000222' } })
    const channel = await made.db.channels.create({ data: { workspace_id: made.workspaceId, type: 'webchat', name: 'Web', external_id: `WEB-${made.workspaceId}` } })
    const conv = await made.db.conversations.create({ data: { workspace_id: made.workspaceId, contact_id: contact.id, channel_id: channel.id, channel_type: 'webchat' } })
    ctx = { workspace: ws, channel: channel as never, conversationId: conv.id, contactId: contact.id, aiAgentId: null }
    const cart = await svc!.getOpenCart(made.workspaceId, conv.id, contact.id, true)
    await svc!.addToCart(cart!, productId, null, 1)
  })
  afterAll(async () => {
    if (made) await pg!.cleanup(made)
  })

  const cart = async () => (await svc!.getOpenCart(made.workspaceId, ctx.conversationId, ctx.contactId, false))!
  const orders = () => made.db.orders.count({ where: { conversation_id: ctx.conversationId } })

  it('a request while the address is asked goes to the agent, not into the address', async () => {
    await chat!.startCheckout(ctx)
    expect((await cart()).checkout.step).toBe('address')
    expect(await chat!.handleCheckoutText(ctx, 'espera, agrégame otra polera')).toBe(false)
    expect((await cart()).checkout.step).toBeUndefined()
    expect((await cart()).checkout.address).toBeUndefined()
    // A later "sí" to the agent is not taken as the address either.
    expect(await chat!.handleCheckoutText(ctx, 'sí')).toBe(false)
  })

  it('the real address is kept and leads to the review', async () => {
    await chat!.startCheckout(ctx)
    expect(await chat!.handleCheckoutText(ctx, 'Av. Larco 123, Miraflores')).toBe(true)
    const co = (await cart()).checkout
    expect(co).toMatchObject({ step: 'review', address: 'Av. Larco 123, Miraflores', customer_name: 'Ana Torres' })
    expect(co.review_hash).toBeTruthy()
  })

  it('"Confirm" on an outdated review shows the new one; then it places the order', async () => {
    await svc!.addToCart(await cart(), productId, null, 1) // the agent added one more
    sent.length = 0
    expect(await chat!.handleCommerceAction(ctx, 'order:confirm')).toBe(true)
    expect(await orders()).toBe(0)
    expect(sent.at(-1)?.text).toContain('cambió')
    expect(sent.at(-1)?.text).toContain('60')
    expect(await chat!.handleCommerceAction(ctx, 'order:confirm')).toBe(true)
    expect(await orders()).toBe(1)
  })
})
