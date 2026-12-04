import type { AppLocale } from '@/i18n/config'
import type { CompetitorSlug } from './meta'

export type Localized<T> = Record<AppLocale, T>

/** Rows of the comparison table, in display order. */
export const FEATURE_KEYS = [
  'whatsapp_api',
  'coexistence',
  'instagram',
  'messenger',
  'telegram',
  'webchat',
  'comment_autoreply',
  'shared_inbox',
  'ai_agent',
  'crm_pipeline',
  'broadcasts',
  'bookings',
  'store',
  'api',
  'free_plan',
  'local_currency_pen',
  'spanish',
] as const

export type FeatureKey = (typeof FEATURE_KEYS)[number]

/**
 * What the competitor's own site showed on the check date.
 *  yes      included
 *  paid     only on higher plans or as a paid add-on
 *  partial  exists with a limitation (see the note)
 *  no       their site explicitly shows it isn't offered
 *  unknown  not found on their site: never shown as a «no»
 */
export type CellValue = 'yes' | 'paid' | 'partial' | 'no' | 'unknown'

export interface Cell {
  v: CellValue
  note?: Localized<string>
}

export interface Competitor {
  slug: CompetitorSlug
  name: string
  website: string
  /** Pages the facts were taken from. */
  sources: string[]
  /** One line on what the product is, from their own homepage. */
  positioning: Localized<string>
  /** Entry price as published, or how they sell it. */
  pricing: Localized<string>
  features: Partial<Record<FeatureKey, Cell>>
  /** Reasons to pick Whasalia over this one (true for every reader). */
  reasons: Localized<string[]>
}
