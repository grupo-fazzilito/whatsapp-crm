'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Coins, ExternalLink, FlaskConical, Loader2, Minus, Plus, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useI18n } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { MAX_PACK_CREDITS, PACK_STEP, formatUsd, packQuote } from '@/lib/billing/credit-packs';
import type { PurchaseReceipt, PurchaseRow, VenezuelaBilling } from './billing-data';

type Outcome = { kind: 'paid'; credits: number } | { kind: 'pending' } | { kind: 'failed' } | null;

/**
 * Venezuela: buy prepaid credits with Mispidi (US$, charged in bolívares at the
 * BCV rate), in steps of 1,000. Each 1,000 add days of the paid plan; credits
 * never expire. Coming back from Mispidi (?purchase=id) the payment is read back.
 * `?test=true` pays on Mispidi's sandbox (certification) when its keys are set.
 */
export function CreditPurchaseCard({
  data,
  paid,
  paidUntil,
  onChanged,
  compact = false,
}: {
  data: VenezuelaBilling;
  /** Has the paid plan now (from the server). */
  paid: boolean;
  paidUntil: string | null;
  onChanged: () => void;
  /** Inside a dialog: no card frame, no history. */
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const [credits, setCredits] = useState(PACK_STEP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  const nf = new Intl.NumberFormat(tag);
  const date = (iso: string) => new Intl.DateTimeFormat(tag, { dateStyle: 'medium' }).format(new Date(iso));
  const quote = packQuote(credits, data.pricing);
  const active = paid && !!paidUntil;
  const testMode = params.get('test') === 'true';
  const ready = testMode ? data.test_ready : data.ready;

  // Back from Mispidi: read the payment back a few times (the webhook may come a moment later).
  const returned = params.get('purchase');
  const failedReturn = params.get('failed') === '1';
  useEffect(() => {
    if (!returned || compact) return;
    let alive = true;
    let tries = 0;
    const check = async () => {
      tries += 1;
      const res = await fetch(`/api/billing/purchases/${encodeURIComponent(returned)}`, { cache: 'no-store' }).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { purchase: PurchaseRow }) : null;
      if (!alive) return;
      const p = body?.purchase;
      if (p?.status === 'paid') {
        setOutcome({ kind: 'paid', credits: p.credits });
        onChanged();
        return;
      }
      if (p && p.status !== 'pending') return setOutcome({ kind: 'failed' });
      if (tries < 6) setTimeout(() => void check(), 4000);
      else setOutcome(failedReturn ? { kind: 'failed' } : { kind: 'pending' });
    };
    void check();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per return
  }, [returned]);

  const step = (dir: 1 | -1) => setCredits((c) => Math.min(MAX_PACK_CREDITS, Math.max(PACK_STEP, c + dir * PACK_STEP)));
  const typed = (v: string) => {
    const n = Math.round(Number(v) / PACK_STEP) * PACK_STEP;
    if (Number.isFinite(n)) setCredits(Math.min(MAX_PACK_CREDITS, Math.max(PACK_STEP, n)));
  };

  const pay = async () => {
    setError(null);
    setBusy(true);
    const res = await fetch('/api/billing/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testMode ? { credits, test: true } : { credits }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { payment_url?: string; error?: string } | null;
    if (!res?.ok || !body?.payment_url) {
      setBusy(false);
      return setError(body?.error ?? t('billing.errors.generic'));
    }
    window.location.assign(body.payment_url);
  };

  const content = (
    <div className="space-y-4">
      {testMode && (
        <p className="flex items-start gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800 dark:bg-sky-500/10 dark:text-sky-300">
          <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />
          {data.test_ready ? t('vePurchase.test.banner') : t('vePurchase.test.off')}
        </p>
      )}
      {outcome && (
        <p
          role="status"
          className={cn(
            'flex items-start gap-2 rounded-lg px-3 py-2 text-sm',
            outcome.kind === 'paid'
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'
              : outcome.kind === 'pending'
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'
                : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
          )}
        >
          {outcome.kind === 'paid' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : outcome.kind === 'pending' ? <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
          {outcome.kind === 'paid' ? t('vePurchase.outcome.paid', { n: nf.format(outcome.credits) }) : t(`vePurchase.outcome.${outcome.kind}`)}
        </p>
      )}

      <p className="text-sm text-slate-600 dark:text-slate-300">
        {active ? t('vePurchase.paidUntil', { date: date(paidUntil!) }) : t('vePurchase.freePlan')}
      </p>

      <div className="space-y-1.5">
        <label htmlFor="ve-credits" className="text-sm font-medium text-slate-900 dark:text-white">
          {t('vePurchase.credits')}
        </label>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" onClick={() => step(-1)} disabled={credits <= PACK_STEP || busy} aria-label={t('vePurchase.less')}>
            <Minus className="size-4" aria-hidden />
          </Button>
          <input
            id="ve-credits"
            type="number"
            inputMode="numeric"
            min={PACK_STEP}
            max={MAX_PACK_CREDITS}
            step={PACK_STEP}
            value={credits}
            onChange={(e) => typed(e.target.value)}
            disabled={busy}
            aria-describedby="ve-credits-help"
            className="h-9 w-32 rounded-md border border-input bg-transparent px-3 text-center text-base font-semibold tabular-nums shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="button" variant="outline" size="icon" onClick={() => step(1)} disabled={credits >= MAX_PACK_CREDITS || busy} aria-label={t('vePurchase.more')}>
            <Plus className="size-4" aria-hidden />
          </Button>
        </div>
        <p id="ve-credits-help" className="text-xs text-slate-500 dark:text-slate-400">
          {t('vePurchase.step', { price: formatUsd(data.pricing.price_cents) })}
        </p>
      </div>

      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
        <div className="flex items-center justify-between gap-4 px-3 py-2">
          <dt className="text-slate-600 dark:text-slate-300">{t('vePurchase.total')}</dt>
          <dd className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">{formatUsd(quote.amount_cents)}</dd>
        </div>
        {quote.plan_days > 0 && (
          <div className="flex items-center justify-between gap-4 px-3 py-2">
            <dt className="text-slate-600 dark:text-slate-300">{t('vePurchase.planDaysLabel')}</dt>
            <dd className="font-medium tabular-nums text-slate-900 dark:text-white">{t('vePurchase.planDays', { n: nf.format(quote.plan_days) })}</dd>
          </div>
        )}
      </dl>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('vePurchase.notes')}</p>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {ready ? (
        <div className="space-y-1">
          {/* Locked while the request is in flight (Mispidi: no double debit). */}
          <Button type="button" onClick={() => void pay()} disabled={busy} aria-busy={busy} className="w-full sm:w-auto">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Coins className="size-4" aria-hidden />}
            {t('vePurchase.pay', { price: formatUsd(quote.amount_cents) })}
          </Button>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('vePurchase.poweredBy')}</p>
        </div>
      ) : testMode ? null : (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t('vePurchase.notReady')}</p>
      )}
    </div>
  );

  if (compact) return content;

  const history = data.purchases;
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="size-5 text-primary" aria-hidden /> {t('vePurchase.title')}
          </CardTitle>
          <CardDescription>{t('vePurchase.description')}</CardDescription>
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('vePurchase.history')}</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('vePurchase.empty')}</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800/60">
              {history.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {t('vePurchase.row', { n: nf.format(p.credits) })}
                      {p.test && (
                        <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">{t('vePurchase.test.badge')}</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {date(p.paid_at ?? p.created_at)}
                      {p.plan_days > 0 ? ` · ${t('vePurchase.planDays', { n: nf.format(p.plan_days) })}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-slate-900 dark:text-white">{formatUsd(p.amount_cents)}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-medium',
                        p.status === 'paid' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
                      )}
                    >
                      {t(`vePurchase.status.${p.status === 'paid' ? 'paid' : 'pending'}`)}
                    </span>
                  </div>
                  {p.status === 'paid' && p.receipt && <Receipt receipt={p.receipt} purchase={p} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Mispidi's proof of payment for a paid purchase: who paid, how much, bank reference and SPIDI's receipt link. */
function Receipt({ receipt, purchase }: { receipt: PurchaseReceipt; purchase: PurchaseRow }) {
  const { t, locale } = useI18n();
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  const bs = new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const when = receipt.date ?? purchase.paid_at;
  const method = receipt.method ? t(`vePurchase.receipt.methods.${receipt.method}`) : null;
  const rows: [string, string | null][] = [
    [t('vePurchase.receipt.payer'), receipt.payer],
    [t('vePurchase.receipt.document'), receipt.document],
    [t('vePurchase.receipt.amountUsd'), formatUsd(purchase.amount_cents)],
    [t('vePurchase.receipt.amountVes'), receipt.amount_ves ? `Bs ${bs.format(receipt.amount_ves)}` : null],
    [t('vePurchase.receipt.rate'), receipt.bcv_rate ? bs.format(receipt.bcv_rate) : null],
    [t('vePurchase.receipt.method'), method && !method.startsWith('vePurchase.') ? method : receipt.method],
    [t('vePurchase.receipt.bank'), receipt.bank],
    [t('vePurchase.receipt.reference'), receipt.reference],
    [t('vePurchase.receipt.transaction'), receipt.transaction_id],
    [t('vePurchase.receipt.date'), when ? new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(when)) : null],
  ];
  return (
    <details className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
      <summary className="cursor-pointer font-medium text-primary">{t('vePurchase.receipt.show')}</summary>
      <p className="mt-2 font-semibold text-slate-900 dark:text-white">{t('vePurchase.receipt.title')}</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
              <dd className="tabular-nums text-slate-900 dark:text-white">{v}</dd>
            </div>
          ))}
      </dl>
      {receipt.url && (
        <a href={receipt.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-medium text-primary hover:underline">
          {t('vePurchase.receipt.open')} <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{t('vePurchase.poweredBy')}</p>
    </details>
  );
}
