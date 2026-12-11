'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { PLAN_LINK } from '@/hooks/use-paid-plan';
import { useI18n } from '@/i18n/client';
import { formatPlanCents } from '@/lib/billing/subscription-pricing';
import { formatUsd } from '@/lib/billing/credit-packs';
import { cn } from '@/lib/utils';

// "Suscribirme · S/ 9.90 al mes" (Peru) or "Comprar créditos · US$ 6 cada
// 1,000" (Venezuela) in the header (desktop) for admins of a business on the
// free plan. Opens the plan dialog (Settings → Facturación).

/** Peru: the monthly plan's price. Venezuela: the price of 1,000 prepaid credits (US$). */
type Offer = { kind: 'plan' | 'credits'; cents: number };

const cache = new Map<string, Promise<Offer | null>>();

function fetchOffer(wsId: string): Promise<Offer | null> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch('/api/billing/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { paid?: boolean; market?: string; plan_price_cents?: number | null; credit_price_cents?: number | null } | null): Offer | null => {
        if (!d || d.paid) return null;
        if (d.market === 'VE') return typeof d.credit_price_cents === 'number' ? { kind: 'credits', cents: d.credit_price_cents } : null;
        return typeof d.plan_price_cents === 'number' ? { kind: 'plan', cents: d.plan_price_cents } : null;
      })
      .catch(() => null);
    cache.set(wsId, p);
    setTimeout(() => cache.delete(wsId), 60_000);
  }
  return p;
}

/** What to offer while the business is on the free plan (null otherwise or while loading). */
export function useSubscribeOfferDetail(): Offer | null {
  const { workspace, can } = useWorkspace();
  const wsId = workspace?.id;
  const admin = can('admin');
  const [offer, setOffer] = useState<{ ws: string; offer: Offer | null } | null>(null);
  useEffect(() => {
    if (!wsId || !admin) return;
    let alive = true;
    void fetchOffer(wsId).then((o) => alive && setOffer({ ws: wsId, offer: o }));
    return () => {
      alive = false;
    };
  }, [wsId, admin]);
  return admin && offer && offer.ws === wsId ? offer.offer : null;
}

/** The plan's monthly price while the business is on the free plan (Peru; null otherwise or while loading). */
export function useSubscribeOffer(): number | null {
  const offer = useSubscribeOfferDetail();
  return offer?.kind === 'plan' ? offer.cents : null;
}

/** Header button: desktop only. */
export function SubscribeButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const offer = useSubscribeOfferDetail();
  if (!offer) return null;
  return (
    <Link
      href={PLAN_LINK}
      className={cn(
        'hidden h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:inline-flex',
        className,
      )}
    >
      <Sparkles className="size-4" aria-hidden />
      {offer.kind === 'credits' ? t('vePurchase.buyButton', { price: formatUsd(offer.cents) }) : t('invoicing.subscribe.button', { price: formatPlanCents(offer.cents) })}
    </Link>
  );
}
