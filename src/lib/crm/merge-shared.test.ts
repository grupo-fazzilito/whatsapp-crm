import { describe, expect, it } from 'vitest'
import { defaultPick, mayMergeContacts } from './merge-shared'

describe('contact merge rules', () => {
  it('lets admins and members with the Contacts section merge', () => {
    expect(mayMergeContacts('owner', null)).toBe(true)
    expect(mayMergeContacts('admin', ['inbox'])).toBe(true)
    expect(mayMergeContacts('agent', null)).toBe(true)
    expect(mayMergeContacts('agent', ['contacts', 'inbox'])).toBe(true)
    expect(mayMergeContacts('agent', ['inbox', 'pipelines'])).toBe(false)
    expect(mayMergeContacts(null, null)).toBe(false)
  })

  it("keeps the target's value unless it is empty", () => {
    expect(defaultPick('Ana', 'Ana IG')).toBe('target')
    expect(defaultPick(null, '+51999')).toBe('source')
    expect(defaultPick('  ', 'x')).toBe('source')
    expect(defaultPick(null, null)).toBe('target')
  })
})
