'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useWorkspace } from '@/hooks/use-workspace';
import { useI18n } from '@/i18n/client';
import { marketOf } from '@/lib/workspace/countries';

/** Where every "subscribe" link opens the plan dialog. */
export const PLAN_LINK = '/settings?tab=invoicing&plan=1';

interface BillingStatus {
  paid?: boolean;
  /** Credits one AI-written post caption uses (admin billing settings). */
  social_caption_cost?: number;
}

// One request per workspace for every component on the page that asks.
const cache = new Map<string, Promise<BillingStatus>>();

function fetchStatus(wsId: string): Promise<BillingStatus> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch('/api/billing/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: BillingStatus | null) => d ?? {})
      .catch(() => ({}));
    cache.set(wsId, p);
    // Fresh again after a minute (the owner may have just subscribed).
    setTimeout(() => cache.delete(wsId), 60_000);
  }
  return p;
}

/** Whether the business pays the plan (null while loading). */
export function usePaidPlan(): boolean | null {
  const { workspace } = useWorkspace();
  const wsId = workspace?.id;
  const [paid, setPaid] = useState<{ ws: string; paid: boolean } | null>(null);
  useEffect(() => {
    if (!wsId) return;
    let alive = true;
    void fetchStatus(wsId).then((v) => alive && setPaid({ ws: wsId, paid: !!v.paid }));
    return () => {
      alive = false;
    };
  }, [wsId]);
  return paid && paid.ws === wsId ? paid.paid : null;
}

/** Credits an AI-written post caption uses, as configured (null while loading). */
export function useSocialCaptionCost(): number | null {
  const { workspace } = useWorkspace();
  const wsId = workspace?.id;
  const [cost, setCost] = useState<{ ws: string; n: number | null } | null>(null);
  useEffect(() => {
    if (!wsId) return;
    let alive = true;
    void fetchStatus(wsId).then((v) => alive && setCost({ ws: wsId, n: typeof v.social_caption_cost === 'number' ? v.social_caption_cost : null }));
    return () => {
      alive = false;
    };
  }, [wsId]);
  return cost && cost.ws === wsId ? cost.n : null;
}

/** Toast for a paid-only export tried on the free plan, with the way to subscribe. */
export function usePaidOnlyToast(): () => void {
  const { t } = useI18n();
  const router = useRouter();
  const { workspace } = useWorkspace();
  // Venezuela gets the paid plan by buying credits.
  const label = marketOf(workspace?.country) === 'VE' ? t('vePurchase.title') : t('billing.paidOnly.subscribe');
  return () => toast.info(t('billing.paidOnly.exports'), { action: { label, onClick: () => router.push(PLAN_LINK) } });
}
