// Client-safe parts of «Unir con otro contacto» (see ./merge.ts).

export const MERGE_FIELDS = ['name', 'phone', 'email', 'company', 'avatar_url'] as const
export type MergeField = (typeof MERGE_FIELDS)[number]
export type MergePick = 'source' | 'target'

export interface MergeChoices {
  /** Which contact each field is taken from (default: defaultPick). */
  fields?: Partial<Record<MergeField, MergePick>>
  /** custom_field_id → which value wins when both have one (default: target). */
  custom_values?: Record<string, MergePick>
}

export interface MergeSide {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  company: string | null
  avatar_url: string | null
  created_at: string | null
  identities: { channel_type: string; external_id: string; handle: string | null }[]
  tag_ids: string[]
  custom_values: Record<string, string | null>
  conversations: number
}

export interface MergePreview {
  target: MergeSide
  source: MergeSide
  /** Custom fields both contacts filled with different values. */
  custom_conflicts: { id: string; name: string }[]
}

/** The target's value, unless it is empty and the source has one. */
export function defaultPick(target: string | null | undefined, source: string | null | undefined): MergePick {
  return !target?.trim() && source?.trim() ? 'source' : 'target'
}

/** Who may merge contacts: admins, and members with the Contacts section open. */
export function mayMergeContacts(role: string | null | undefined, sections: readonly string[] | null | undefined): boolean {
  if (role === 'owner' || role === 'admin') return true
  if (role !== 'agent') return false
  return !sections || sections.includes('contacts')
}
