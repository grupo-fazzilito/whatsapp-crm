import { describe, expect, it } from 'vitest'
import { accessAllows, conversationFilter, effectiveInboxScope, normalizeInboxScope, type InboxAccess } from './scope'

describe('inbox scope', () => {
  it('owners and admins always see everything; unknown values mean all', () => {
    expect(effectiveInboxScope('owner', 'assigned')).toBe('all')
    expect(effectiveInboxScope('admin', 'teams')).toBe('all')
    expect(effectiveInboxScope('agent', 'teams')).toBe('teams')
    expect(normalizeInboxScope('x')).toBe('all')
    expect(normalizeInboxScope(null)).toBe('all')
  })

  it('decides per conversation', () => {
    const mine = { kind: 'assigned', userId: 'u' } as const
    const teams: InboxAccess = { kind: 'teams', userId: 'u', teamIds: ['t'] }
    expect(accessAllows({ kind: 'all' }, {})).toBe(true)
    expect(accessAllows(mine, { assigned_agent_id: 'u' })).toBe(true)
    expect(accessAllows(mine, { assigned_agent_id: null, team_id: 't' })).toBe(false)
    expect(accessAllows(teams, { team_id: 't' })).toBe(true)
    expect(accessAllows(teams, { assigned_agent_id: 'u' })).toBe(true)
    expect(accessAllows(teams, { assigned_agent_id: 'v', team_id: 'z' })).toBe(false)
  })

  it('builds the Prisma filter', () => {
    expect(conversationFilter({ kind: 'all' })).toBeNull()
    expect(conversationFilter({ kind: 'assigned', userId: 'u' })).toEqual({ assigned_agent_id: 'u' })
    expect(conversationFilter({ kind: 'teams', userId: 'u', teamIds: [] })).toEqual({ OR: [{ assigned_agent_id: 'u' }] })
  })
})
