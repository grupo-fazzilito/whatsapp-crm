// Zoho CRM options shared by the settings card (client) and the server. Pure.

export const DIRECTIONS = ['to_zoho', 'from_zoho', 'both'] as const
export type Direction = (typeof DIRECTIONS)[number]

/** What a closed chat sends to Zoho: nothing, a note with the last message (default), or the AI summary (charged). */
export const CONVERSATION_MODES = ['none', 'last_message', 'ai_summary'] as const
export type ConversationMode = (typeof CONVERSATION_MODES)[number]

/** Whasalia contact fields that can be mapped. Custom fields are `cf:<custom_field id>`. */
export const LOCAL_FIELDS = ['name', 'phone', 'email', 'company', 'origin', 'origin_detail'] as const
export type LocalField = (typeof LOCAL_FIELDS)[number]

export interface FieldMapping {
  /** LocalField or `cf:<uuid>` */
  source: string
  /** Zoho field API name in Leads (and Contacts when it exists there) */
  target: string
}

/**
 * Works without touching anything: Last_Name is mandatory in Leads and
 * Contacts, so the name goes there (the phone when there is no name).
 */
export const DEFAULT_FIELD_MAP: FieldMapping[] = [
  { source: 'name', target: 'Last_Name' },
  { source: 'phone', target: 'Mobile' },
  { source: 'phone', target: 'Phone' },
  { source: 'email', target: 'Email' },
  { source: 'company', target: 'Company' },
  { source: 'origin', target: 'Lead_Source' },
]
