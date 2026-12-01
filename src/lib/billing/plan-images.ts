import 'server-only'
import { getPlatformSetting, setPlatformSetting } from '@/lib/platform/settings'

// Picture of each plan on the pricing page, set from the admin panel
// (platform_settings 'plan_images'). Files live in the public catalog bucket
// under platform/plans/.

export const PLAN_IMAGE_KEYS = ['free', 'paid'] as const
export type PlanImageKey = (typeof PLAN_IMAGE_KEYS)[number]
export type PlanImages = Record<PlanImageKey, string | null>

export const PLAN_IMAGE_PREFIX = 'platform/plans/'

const valid = (v: unknown): string | null => (typeof v === 'string' && v.includes(`/api/files/catalog/${PLAN_IMAGE_PREFIX}`) && v.length <= 500 ? v : null)

export async function getPlanImages(): Promise<PlanImages> {
  const raw = (await getPlatformSetting<Record<string, unknown>>('plan_images')) ?? {}
  return { free: valid(raw.free), paid: valid(raw.paid) }
}

export async function setPlanImage(key: PlanImageKey, url: string | null, userId: string | null): Promise<PlanImages> {
  const next = { ...(await getPlanImages()), [key]: url }
  await setPlatformSetting('plan_images', next, userId)
  return next
}
