'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { PLAN_LINK } from '@/hooks/use-paid-plan';
import { useI18n } from '@/i18n/client';
import { formatPlanCents } from '@/lib/billing/subscription-pricing';
import { cn } from '@/lib/utils';

// "Suscribirme · S/ 9.90 al mes" in the header (desktop) for admins of a
// business on the free plan. Opens the plan dialog (Settings → Facturación).

const cache = new Map<string, Promise<number | null>>();

function fetchOffer(wsId: string): Promise<number | null> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch('/api/billing/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { paid?: boolean; plan_price_cents?: number | null } | null) => (d && !d.paid && typeof d.plan_price_cents === 'number' ? d.plan_price_cents : null))
      .catch(() => null);
    cache.set(wsId, p);
    setTimeout(() => cache.delete(wsId), 60_000);
  }
  return p;
}

/** The plan's monthly price while the business is on the free plan (null otherwise or while loading). */
export function useSubscribeOffer(): number | null {
  const { workspace, can } = useWorkspace();
  const wsId = workspace?.id;
  const admin = can('admin');
  const [offer, setOffer] = useState<{ ws: string; cents: number | null } | null>(null);
  useEffect(() => {
    if (!wsId || !admin) return;
    let alive = true;
    void fetchOffer(wsId).then((cents) => alive && setOffer({ ws: wsId, cents }));
    return () => {
      alive = false;
    };
  }, [wsId, admin]);
  return admin && offer && offer.ws === wsId ? offer.cents : null;
}

/** Header button: desktop only. */
export function SubscribeButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const cents = useSubscribeOffer();
  if (cents === null) return null;
  return (
    <Link
      href={PLAN_LINK}
      className={cn(
        'hidden h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:inline-flex',
        className,
      )}
    >
      <Sparkles className="size-4" aria-hidden />
      {t('invoicing.subscribe.button', { price: formatPlanCents(cents) })}
    </Link>
  );
}
