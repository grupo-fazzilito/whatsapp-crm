'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CalendarClock, Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatPlanCents, type SubscriptionPricing } from '@/lib/billing/subscription-pricing';
import type { SpecialPlanView } from '@/lib/billing/special-plans';
import { SubscriptionCard, type SubscriptionView } from './subscription-card';
import type { BillingAccount } from './account-form';

interface Data {
  plan: SpecialPlanView;
  pricing: SubscriptionPricing;
  subscription: SubscriptionView | null;
  assigned: boolean;
  subscription_ready: boolean;
  culqi_public_key: string | null;
  account: BillingAccount | null;
}

const ACTIVE = new Set(['active', 'trialing', 'past_due']);

/**
 * The page behind a special plan's hidden link: a business with no plan
 * subscribes to it with its card; one already on a plan moves to it at its
 * next renewal.
 */
export function SpecialPlanSignup({ token }: { token: string }) {
  const { t } = useI18n();
  const { role, workspace } = useWorkspace();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'invalid' | 'forbidden' | 'error'>('loading');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/billing/special-plan/${encodeURIComponent(token)}`, { cache: 'no-store' }).catch(() => null);
    if (!res) return setState('error');
    if (res.status === 404) return setState('invalid');
    if (res.status === 403) return setState('forbidden');
    if (!res.ok) return setState('error');
    setData((await res.json()) as Data);
    setState('ready');
  }, [token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const schedule = async () => {
    setBusy(true);
    const res = await fetch('/api/billing/culqi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'plan_link', plan_token: token }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return toast.error(t('specialPlan.client.error'));
    toast.success(t('specialPlan.client.scheduled'));
    void load();
  };

  const box = 'mx-auto max-w-xl space-y-4 p-4 sm:p-6';
  if (state === 'loading') return <div className={box}><Loader2 className="size-5 animate-spin text-slate-400" aria-label={t('common.loading')} /></div>;
  if (state === 'invalid') return <div className={box}><p className="text-sm text-muted-foreground">{t('specialPlan.client.invalid')}</p></div>;
  if (state === 'forbidden' || (role && role !== 'owner' && role !== 'admin')) return <div className={box}><p className="text-sm text-muted-foreground">{t('specialPlan.client.adminsOnly')}</p></div>;
  if (state === 'error' || !data) return <div className={box}><p className="text-sm text-red-600">{t('billing.errors.generic')}</p></div>;

  const active = !!data.subscription && ACTIVE.has(data.subscription.status);
  return (
    <div className={box}>
      <div>
        <h1 className="text-xl font-semibold text-foreground">{data.plan.name}</h1>
        <p className="text-sm text-muted-foreground">{t('specialPlan.client.intro', { business: workspace?.name ?? '' })}</p>
      </div>
      {active ? (
        <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
          <p className="text-foreground">{t('specialPlan.client.alreadyOnPlan', { price: formatPlanCents(data.plan.price_cents) })}</p>
          {data.assigned ? (
            <p className="flex items-center gap-2 text-primary"><CalendarClock className="size-4" aria-hidden /> {t('specialPlan.client.scheduled')}</p>
          ) : (
            <Button onClick={() => void schedule()} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CalendarClock className="size-4" aria-hidden />}
              {t('specialPlan.client.schedule')}
            </Button>
          )}
          <Link href="/settings?tab=invoicing" className="block text-primary underline-offset-2 hover:underline">{t('specialPlan.client.goBilling')}</Link>
        </div>
      ) : (
        <SubscriptionCard
          pricing={data.pricing}
          subscription={data.subscription}
          overage={null}
          ready={data.subscription_ready}
          culqiPublicKey={data.culqi_public_key}
          account={data.account}
          special={data.plan}
          planToken={token}
          onAccountSaved={() => void load()}
          onChanged={() => void load()}
        />
      )}
    </div>
  );
}
