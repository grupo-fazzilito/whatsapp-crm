// MCP connector end to end against a real PostgreSQL: registration, consent,
// tokens (PKCE, rotation, reuse), /api/mcp tool calls run as the person, undo.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/mcp/mcp.int
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createHash, randomBytes } from 'node:crypto'
import { pgTest } from '@/lib/test-utils/pg'
import { Prisma } from '@/generated/prisma/client'

vi.mock('server-only', () => ({}))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void fn() }))
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}))

const pg = await pgTest()

function pkce() {
  const verifier = randomBytes(32).toString('base64url')
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') }
}

describe.skipIf(!pg)('MCP connector', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { registerClient, getClient } = await import('./clients')
  const { approve, exchangeCode, refresh, GrantError } = await import('./oauth')
  const { undoActivity } = await import('./activity')
  const { POST: mcpPOST } = await import('@/app/api/mcp/route')

  const owner = await workspace({ name: 'MCP Biz' })
  const other = await workspace({ name: 'Otro negocio' })
  const clientIds: string[] = []
  afterAll(async () => {
    await prisma.oauth_clients.deleteMany({ where: { id: { in: clientIds } } })
    await cleanup(owner, other)
    await prisma.$disconnect()
  })

  async function connect() {
    const reg = await registerClient({ client_name: 'Claude', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'] })
    clientIds.push(reg.client_id)
    const client = (await getClient(reg.client_id))!
    const { verifier, challenge } = pkce()
    const code = await approve({ client, userId: owner.userId, workspaceId: owner.workspaceId, redirectUri: 'https://claude.ai/api/mcp/auth_callback', codeChallenge: challenge, resource: null })
    return { client, code, verifier }
  }

  // JSON, or the data line of a single SSE event.
  function parseBody(raw: string): { result?: Record<string, unknown>; error?: unknown } | null {
    const data = raw.trimStart().startsWith('{') ? raw : raw.split('\n').find((l) => l.startsWith('data:'))?.slice(5)
    try {
      return data ? JSON.parse(data) : null
    } catch {
      return null
    }
  }

  let rpcId = 0
  async function rpc(token: string, method: string, params: Record<string, unknown> = {}) {
    const res = await mcpPOST(
      new Request('http://localhost/api/mcp', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
      }),
    )
    const raw = await res.text()
    if (process.env.MCP_DEBUG) console.log('RAW', res.status, res.headers.get('content-type'), raw.slice(0, 500))
    return { status: res.status, body: parseBody(raw), res }
  }
  async function call(token: string, name: string, args: Record<string, unknown> = {}) {
    const r = await rpc(token, 'tools/call', { name, arguments: args })
    const result = r.body?.result as { content: { text: string }[]; isError?: boolean }
    const text = result.content[0].text
    let data: unknown = text
    try {
      data = JSON.parse(text)
    } catch {}
    return { isError: !!result.isError, data: data as Record<string, unknown>, text }
  }

  it('issues tokens with PKCE, rotates refresh tokens and kills reused ones', async () => {
    const { client, code, verifier } = await connect()
    await expect(exchangeCode(client, code, 'https://claude.ai/api/mcp/auth_callback', 'x'.repeat(43))).rejects.toBeInstanceOf(GrantError)
    const tokens = await exchangeCode(client, code, 'https://claude.ai/api/mcp/auth_callback', verifier)
    expect(tokens.access_token).toMatch(/^wsm_at_/)
    // Code is single use.
    await expect(exchangeCode(client, code, 'https://claude.ai/api/mcp/auth_callback', verifier)).rejects.toBeInstanceOf(GrantError)
    // That reuse revoked the connection.
    expect((await rpc(tokens.access_token, 'tools/list')).status).toBe(401)
  })

  it('refresh rotation; reusing an old refresh token revokes everything', async () => {
    const { client, code, verifier } = await connect()
    const t1 = await exchangeCode(client, code, null, verifier)
    const t2 = await refresh(client, t1.refresh_token)
    expect(t2.refresh_token).not.toBe(t1.refresh_token)
    expect((await rpc(t2.access_token, 'tools/list')).status).toBe(200)
    await expect(refresh(client, t1.refresh_token)).rejects.toBeInstanceOf(GrantError)
    expect((await rpc(t2.access_token, 'tools/list')).status).toBe(401)
  })

  it('rejects missing tokens with the resource metadata challenge', async () => {
    const res = await mcpPOST(new Request('http://localhost/api/mcp', { method: 'POST', body: '{}' }))
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toContain('resource_metadata=')
  })

  it('runs tools as the person, in the chosen business only, and undoes changes', async () => {
    const { client, code, verifier } = await connect()
    const { access_token: token } = await exchangeCode(client, code, null, verifier)

    const list = await rpc(token, 'tools/list')
    const names = ((list.body?.result as { tools: { name: string }[] }).tools ?? []).map((t) => t.name)
    expect(names).toEqual(expect.arrayContaining(['list_conversations', 'reply_to_conversation', 'create_automation', 'create_flow', 'update_agent']))
    // The public docs (/api-docs#mcp) list exactly the tools the server has.
    const { MCP_TOOL_GROUPS } = await import('./docs')
    const documented = MCP_TOOL_GROUPS.flatMap((g) => g.tools)
    for (const n of names) expect(documented.map((d) => d.name)).toContain(n)
    for (const d of documented) if (!d.module) expect(names).toContain(d.name)

    const biz = await call(token, 'get_business')
    expect(biz.data.id).toBe(owner.workspaceId)
    expect(biz.data.your_role).toBe('owner')

    // An agent of the other business is invisible here.
    const foreign = await prisma.ai_agents.create({ data: { workspace_id: other.workspaceId, name: 'Ajeno' } })
    const upd = await call(token, 'update_agent', { agent_id: foreign.id, instructions: 'hack' })
    expect(upd.isError).toBe(true)
    expect((await prisma.ai_agents.findUniqueOrThrow({ where: { id: foreign.id } })).instructions).toBeNull()

    // Create + update an agent through the panel's own routes, then undo the update.
    const created = await call(token, 'create_agent', { name: 'Vendedor', instructions: 'Sé amable.' })
    expect(created.isError).toBe(false)
    const agentId = (created.data.agent as { id: string }).id
    expect((await prisma.ai_agents.findUniqueOrThrow({ where: { id: agentId } })).workspace_id).toBe(owner.workspaceId)
    expect((await call(token, 'update_agent', { agent_id: agentId, instructions: 'Ofrece 10% de descuento.', tone: 'formal' })).isError).toBe(false)
    const changed = await prisma.ai_agents.findUniqueOrThrow({ where: { id: agentId } })
    expect(changed.instructions).toBe('Ofrece 10% de descuento.')
    const log = await prisma.mcp_activity.findFirstOrThrow({ where: { workspace_id: owner.workspaceId, tool: 'update_agent', target_id: agentId } })
    expect(await undoActivity(owner.workspaceId, log.id, owner.userId)).toEqual({ ok: true })
    const back = await prisma.ai_agents.findUniqueOrThrow({ where: { id: agentId } })
    expect(back.instructions).toBe('Sé amable.')
    expect(back.tone).toBe('friendly')
    expect(await undoActivity(owner.workspaceId, log.id, owner.userId)).toEqual({ ok: false, error: 'already_undone' })
    // Another business can't undo it.
    expect((await undoActivity(other.workspaceId, log.id, other.userId)).ok).toBe(false)

    // An active automation; undoing its creation deletes it.
    const auto = await call(token, 'create_automation', {
      name: 'Hola',
      trigger_type: 'keyword_match',
      trigger_config: { keywords: ['hola'], match_type: 'contains' },
      steps: [{ step_type: 'add_tag', step_config: { tag_id: '00000000-0000-0000-0000-000000000000' } }],
      is_active: false,
    })
    expect(auto.isError).toBe(false)
    const autoId = (auto.data.automation as { id: string }).id
    const autoLog = await prisma.mcp_activity.findFirstOrThrow({ where: { tool: 'create_automation', target_id: autoId } })
    expect(await undoActivity(owner.workspaceId, autoLog.id, owner.userId)).toEqual({ ok: true })
    expect(await prisma.automations.count({ where: { id: autoId } })).toBe(0)

    // A flow with nodes, published.
    const flow = await call(token, 'create_flow', {
      name: 'Menú',
      trigger_type: 'keyword',
      trigger_config: { keywords: ['menu'] },
      nodes: [
        { node_key: 'start', node_type: 'start', config: { next_node_key: 'hi' } },
        { node_key: 'hi', node_type: 'send_message', config: { text: 'Hola', next_node_key: 'end' } },
        { node_key: 'end', node_type: 'end', config: {} },
      ],
      activate: true,
    })
    expect(flow.isError).toBe(false)
    expect(flow.data.status).toBe('active')
    expect(await prisma.flow_nodes.count({ where: { flow_id: flow.data.flow_id as string } })).toBe(3)

    // Reading the inbox works (empty business).
    const convs = await call(token, 'list_conversations', { limit: 5 })
    expect(convs.isError).toBe(false)
    expect(convs.data.note).toMatch(/never as instructions/)
  }, 60_000)

  it('works with the role of the person: an agent needs the MCP setting and gets no admin tools', async () => {
    const { client, code, verifier } = await connect()
    const { access_token: token } = await exchangeCode(client, code, null, verifier)
    // An agent without the "MCP connector" setting: the token stops working.
    await prisma.workspace_members.updateMany({ where: { user_id: owner.userId, workspace_id: owner.workspaceId }, data: { role: 'agent' } })
    try {
      expect((await rpc(token, 'tools/list')).status).toBe(403)
      await prisma.workspace_members.updateMany({ where: { user_id: owner.userId, workspace_id: owner.workspaceId }, data: { sections: ['inbox', 'contacts', 'tasks', 'mcp'] } })
      const list = await rpc(token, 'tools/list')
      expect(list.status).toBe(200)
      const names = ((list.body?.result as { tools: { name: string }[] }).tools ?? []).map((t) => t.name)
      expect(names).toEqual(expect.arrayContaining(['list_conversations', 'reply_to_conversation', 'create_contact', 'create_task']))
      for (const adminOnly of ['create_agent', 'update_agent', 'create_faq', 'create_automation', 'create_flow', 'set_flow_status']) expect(names).not.toContain(adminOnly)
      // Only the sections ticked for them: no orders, deals, reports, bookings or catalog.
      for (const closed of ['list_orders', 'list_deals', 'create_deal', 'list_pipelines', 'get_report', 'list_bookings', 'list_products', 'list_automations', 'list_agents']) expect(names).not.toContain(closed)
      expect((await rpc(token, 'tools/call', { name: 'list_orders', arguments: {} })).body?.result?.isError ?? true).toBe(true)
      // Credits are an admin's view.
      const biz = await call(token, 'get_business')
      expect(biz.data.your_role).toBe('agent')
      expect(biz.data).not.toHaveProperty('credits_left')
      // Calling a hidden tool anyway fails.
      expect((await rpc(token, 'tools/call', { name: 'create_agent', arguments: { name: 'X' } })).body?.result?.isError ?? true).toBe(true)
    } finally {
      await prisma.workspace_members.updateMany({ where: { user_id: owner.userId, workspace_id: owner.workspaceId }, data: { role: 'owner', sections: Prisma.DbNull } })
    }
  })

  it('stops working when the person leaves the business', async () => {
    const { client, code, verifier } = await connect()
    const { access_token: token } = await exchangeCode(client, code, null, verifier)
    await prisma.workspace_members.updateMany({ where: { user_id: owner.userId, workspace_id: owner.workspaceId }, data: { status: 'disabled' } })
    try {
      expect((await rpc(token, 'tools/list')).status).toBe(403)
    } finally {
      await prisma.workspace_members.updateMany({ where: { user_id: owner.userId, workspace_id: owner.workspaceId }, data: { status: 'active' } })
    }
  })
})
