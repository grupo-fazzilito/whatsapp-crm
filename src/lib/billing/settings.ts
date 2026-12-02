import 'server-only'
import { getPlatformSetting, setPlatformSetting } from '@/lib/platform/settings'
import { normalizeBilling, type BillingSettings } from './pricing'
import { publicPricing, type PublicPricing } from './plans'
import { listPublicPlans } from './plan-store'
import { getPlanImages } from './plan-images'
import { DEFAULT_PLAN_IMAGES } from './plan-image-defaults'

// platform_settings 'billing' → prices and rules (plain JSON). The plan is
// charged with Culqi (see ./culqi for its keys).

export async function getBillingSettings(): Promise<BillingSettings> {
  return normalizeBilling(await getPlatformSetting<Partial<BillingSettings>>('billing'))
}

/** Plans and credit rules for the public pricing pages (Peru, soles). */
export async function getPublicPricing(): Promise<PublicPricing> {
  const [settings, plans, images] = await Promise.all([getBillingSettings(), listPublicPlans(), getPlanImages()])
  return { ...publicPricing(settings, plans), images: { free: images.free ?? DEFAULT_PLAN_IMAGES.free, paid: images.paid ?? DEFAULT_PLAN_IMAGES.paid } }
}

export async function saveBillingSettings(value: BillingSettings, userId: string | null) {
  await setPlatformSetting('billing', normalizeBilling(value), userId)
}
