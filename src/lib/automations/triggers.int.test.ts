import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { Prisma } from '@/generated/prisma/client'
import { pgTest } from '@/lib/test-utils/pg'

// Real Postgres (TEST_DATABASE_URL); skipped without it. The steps used here
// (tags, contact fields) never call a messaging provider.
const pg = await pgTest()
const events = pg ? await import('./events') : ({} as typeof import('./events'))
const scheduled = pg ? await import('./scheduled') : ({} as typeof import('./scheduled'))

describe.skipIf(!pg)('automation triggers (Postgres)', () => {
  let ws: Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let contactId: string
  let conversationId: string
  let vip: string
  let other: string

  beforeAll(async () => {
    ws = await pg!.workspace()
    await pg!.prisma.workspaces.update({ where: { id: ws.workspaceId }, data: { timezone: 'America/Lima' } })
    contactId = (await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana', phone: '+51987650001' } })).id
    conversationId = (await ws.db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contactId } })).id
    vip = (await ws.db.tags.create({ data: { workspace_id: ws.workspaceId, name: 'VIP' } })).id
    other = (await ws.db.tags.create({ data: { workspace_id: ws.workspaceId, name: 'Otra' } })).id
  })

  afterAll(async () => {
    await pg!.cleanup(ws)
  })

  beforeEach(async () => {
    await ws.db.automation_logs.deleteMany({ where: {} })
    await ws.db.automations.deleteMany({ where: {} })
    await ws.db.contact_tags.deleteMany({ where: {} })
    await ws.db.contacts.updateMany({ where: { id: contactId }, data: { company: null } })
  })

  async function automation(
    trigger_type: string,
    trigger_config: Prisma.InputJsonObject,
    steps: { step_type: string; step_config: Prisma.InputJsonObject }[],
  ) {
    const a = await ws.db.automations.create({
      data: { workspace_id: ws.workspaceId, name: trigger_type, trigger_type, trigger_config, is_active: true },
    })
    for (const [position, s] of steps.entries()) {
      await ws.db.automation_steps.create({ data: { automation_id: a.id, workspace_id: ws.workspaceId, position, ...s } })
    }
    return a
  }

  const runs = (automationId: string) => ws.db.automation_logs.count({ where: { automation_id: automationId } })
  const company = async () => (await ws.db.contacts.findFirst({ where: { id: contactId }, select: { company: true } }))?.company

  describe('tag_added', () => {
    it('fires for the configured tag only, once per tag really added', async () => {
      const a = await automation('tag_added', { tag_id: vip }, [{ step_type: 'update_contact_field', step_config: { field: 'company', value: 'Es VIP' } }])

      expect(await events.addContactTags({ workspaceId: ws.workspaceId, contactId, tagIds: [other] })).toEqual([other])
      expect(await events.addContactTags({ workspaceId: ws.workspaceId, contactId, tagIds: [vip, vip] })).toEqual([vip])
      await vi.waitFor(async () => expect(await runs(a.id)).toBe(1))
      expect(await company()).toBe('Es VIP')

      // Already there: no new event.
      expect(await events.addContactTags({ workspaceId: ws.workspaceId, contactId, tagIds: [vip] })).toEqual([])
      await new Promise((r) => setTimeout(r, 200))
      expect(await runs(a.id)).toBe(1)
    })

    it("doesn't loop when an automation re-adds the tag that triggers it", async () => {
      const a = await automation('tag_added', { tag_id: vip }, [
        { step_type: 'remove_tag', step_config: { tag_id: vip } },
        { step_type: 'add_tag', step_config: { tag_id: vip } },
      ])
      // A second automation chained from it still runs once.
      const b = await automation('tag_added', { tag_id: vip }, [{ step_type: 'update_contact_field', step_config: { field: 'company', value: 'b' } }])

      await events.emitTagAdded({ workspaceId: ws.workspaceId, contactId, tagId: vip })
      await vi.waitFor(async () => expect(await runs(b.id)).toBeGreaterThanOrEqual(2))
      await new Promise((r) => setTimeout(r, 300))
      expect(await runs(a.id)).toBe(1)
      // b: the original event + the one a's add_tag caused (a is skipped for it).
      expect(await runs(b.id)).toBe(2)
    })
  })

  describe('conversation_assigned', () => {
    it('fires when the assignee changes, filtered by the configured member', async () => {
      const anyone = await automation('conversation_assigned', {}, [{ step_type: 'add_tag', step_config: { tag_id: other } }])
      const onlyMe = await automation('conversation_assigned', { agent_id: ws.userId }, [{ step_type: 'add_tag', step_config: { tag_id: vip } }])

      await events.emitConversationAssigned({ workspaceId: ws.workspaceId, conversationId, agentId: ws.userId, previousAgentId: ws.userId })
      await events.emitConversationAssigned({ workspaceId: ws.workspaceId, conversationId, agentId: null, previousAgentId: ws.userId })
      expect(await runs(anyone.id)).toBe(0)

      await events.emitConversationAssigned({ workspaceId: ws.workspaceId, conversationId, agentId: '00000000-0000-4000-8000-000000000001', previousAgentId: null })
      expect(await runs(anyone.id)).toBe(1)
      expect(await runs(onlyMe.id)).toBe(0)

      await events.emitConversationAssigned({ workspaceId: ws.workspaceId, conversationId, agentId: ws.userId, previousAgentId: null })
      expect(await runs(onlyMe.id)).toBe(1)
      const tags = await ws.db.contact_tags.findMany({ where: { contact_id: contactId }, select: { tag_id: true } })
      expect(tags.map((t) => t.tag_id).sort()).toEqual([vip, other].sort())
    })

    it('the auto-assignment write path fires it', async () => {
      const a = await automation('conversation_assigned', {}, [{ step_type: 'update_contact_field', step_config: { field: 'company', value: 'asignada' } }])
      await ws.db.conversations.updateMany({ where: { id: conversationId }, data: { assigned_agent_id: null } })
      const { handOverConversation } = await import('@/lib/inbox/server')
      expect(await handOverConversation({ workspaceId: ws.workspaceId, conversationId, reason: 'test', assigneeUserId: ws.userId })).toBe(ws.userId)
      await vi.waitFor(async () => expect(await runs(a.id)).toBe(1))
    })
  })

  describe('time_based (scheduled)', () => {
    // Friday 2026-12-04 09:00 in Lima = 14:00 UTC.
    const NOW = new Date('2026-12-04T14:03:00Z')

    async function scheduledAutomation(config: Prisma.InputJsonObject) {
      const a = await automation('time_based', config, [{ step_type: 'update_contact_field', step_config: { field: 'company', value: 'programada' } }])
      await pg!.prisma.automations.update({ where: { id: a.id }, data: { created_at: new Date('2026-12-01T00:00:00Z') } })
      return a
    }

    it('runs once per slot for each contact with the tag', async () => {
      const a = await scheduledAutomation({ repeat: 'weekly', time: '09:00', days: [5], tag_id: vip })
      const notToday = await scheduledAutomation({ repeat: 'weekly', time: '09:00', days: [1], tag_id: vip })
      await ws.db.contact_tags.create({ data: { workspace_id: ws.workspaceId, contact_id: contactId, tag_id: vip } })

      const first = await scheduled.processScheduledAutomations(NOW)
      expect(first.ran).toBeGreaterThanOrEqual(1)
      expect(await runs(a.id)).toBe(1)
      expect(await runs(notToday.id)).toBe(0)
      expect(await company()).toBe('programada')
      expect((await ws.db.automations.findFirst({ where: { id: a.id } }))?.schedule_last_slot).toBe('2026-12-04T09:00')

      // The next cron tick (or an overlapping one) doesn't run the slot again.
      await scheduled.processScheduledAutomations(new Date('2026-12-04T14:08:00Z'))
      expect(await runs(a.id)).toBe(1)
    })

    it('reads legacy configs and runs without a contact when no tag is chosen', async () => {
      const legacy = await scheduledAutomation({ schedule: '0 9 * * 1-5' })
      await scheduled.processScheduledAutomations(NOW)
      const logs = await ws.db.automation_logs.findMany({ where: { automation_id: legacy.id } })
      expect(logs).toHaveLength(1)
      expect(logs[0].contact_id).toBeNull()
      expect(logs[0].trigger_event).toBe('time_based')
    })
  })
})
