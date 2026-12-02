'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useWorkspace } from '@/hooks/use-workspace';
import { useI18n } from '@/i18n/client';

/** Where every "subscribe" link opens the plan dialog. */
export const PLAN_LINK = '/settings?tab=invoicing&plan=1';

// One request per workspace for every component on the page that asks.
const cache = new Map<string, Promise<boolean>>();

function fetchPaid(wsId: string): Promise<boolean> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch('/api/billing/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { paid?: boolean } | null) => !!d?.paid)
      .catch(() => false);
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
    void fetchPaid(wsId).then((v) => alive && setPaid({ ws: wsId, paid: v }));
    return () => {
      alive = false;
    };
  }, [wsId]);
  return paid && paid.ws === wsId ? paid.paid : null;
}

/** Toast for a paid-only export tried on the free plan, with the way to subscribe. */
export function usePaidOnlyToast(): () => void {
  const { t } = useI18n();
  const router = useRouter();
  return () => toast.info(t('billing.paidOnly.exports'), { action: { label: t('billing.paidOnly.subscribe'), onClick: () => router.push(PLAN_LINK) } });
}
