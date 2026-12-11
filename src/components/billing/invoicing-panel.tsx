'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ExternalLink, FileDown, Loader2, Receipt, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatSoles } from '@/lib/billing/plans';
import { formatPlanCents, planCents } from '@/lib/billing/subscription-pricing';
import { SubscriptionCard } from './subscription-card';
import { DOC_TYPES } from '@/lib/billing/account';
import { AccountForm } from './account-form';
import { useBillingData } from './billing-data';
import { CreditPurchaseCard } from './credit-purchase-card';

const ACTIVE = new Set(['active', 'trialing', 'past_due']);


/**
 * Settings → Billing: every charge made first; the plan with every date and
 * amount, the subscribe / card / cancel buttons (same as in Tokens) and the
 * billing details open in a dialog from the link beside the title.
 */
export function InvoicingPanel() {
  const { t, locale } = useI18n();
  const { data, loading, load } = useBillingData();
  // ?plan=1 (the subscribe links across the app) opens the plan dialog straight away.
  const [planOpen, setPlanOpen] = useState(useSearchParams().get('plan') === '1');
  const tag = locale === 'en' ? 'en-US' : 'es-PE';
  const nf = new Intl.NumberFormat(tag);
  const date = (iso: string, withTime = false) =>
    new Intl.DateTimeFormat(tag, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(iso));

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> {t('common.loading')}
      </div>
    );
  }
  if (!data) return <p className="text-sm text-red-600">{t('billing.errors.generic')}</p>;
  // Venezuela buys prepaid credits with Mispidi (no monthly plan, IGV or SUNAT).
  if (data.market === 'VE' && data.venezuela) return <CreditPurchaseCard data={data.venezuela} paid={data.paid} paidUntil={data.paid_until} onChanged={() => void load()} />;

  const sub = data.subscription;
  const active = !!sub && ACTIVE.has(sub.status);
  const pricing = data.subscription_pricing;
  const money = (cents: number) => formatPlanCents(cents);
  const status = !sub
    ? t('invoicing.status.none')
    : sub.status === 'past_due'
      ? t('invoicing.status.pastDue')
      : !active
        ? t('invoicing.status.canceled')
        : sub.cancel_at_period_end
          ? t('invoicing.status.canceling')
          : t('invoicing.status.active');
  const statusCls = !active
    ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
    : sub!.status === 'past_due' || sub!.cancel_at_period_end
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300';
  const overageCents = active && data.overage ? data.overage.cents : 0;
  // Next charge: the plan (unless it ends) plus the extra credits used so far this month.
  const nextCharge = active ? (sub!.cancel_at_period_end ? 0 : sub!.price_cents) + overageCents : 0;
  const account = data.account;

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: t('invoicing.fields.plan'), value: active ? (data.special_plan ? `${data.special_plan.name} · ${t('subscription.plan', { n: nf.format(sub!.tokens) })}` : t('subscription.plan', { n: nf.format(sub!.tokens) })) : data.plan.name },
    {
      label: t('invoicing.fields.status'),
      value: <Badge variant="secondary" className={statusCls}>{status}</Badge>,
    },
    {
      label: t('invoicing.fields.price'),
      // Free plan: nothing is charged; the paid plan's price goes on its own line.
      value: active ? `${money(sub!.price_cents)} ${t('invoicing.perMonthIgv')}` : t('invoicing.free'),
    },
    {
      label: t('invoicing.fields.balance'),
      value: (
        <span>
          {t('invoicing.credits', { n: nf.format(data.balance) })}{' '}
          <Link href="/settings?tab=billing" onClick={() => setPlanOpen(false)} className="text-xs font-medium text-primary hover:underline">
            {t('invoicing.seeUsage')}
          </Link>
        </span>
      ),
    },
  ];
  if (!active) {
    rows.push({
      label: t('invoicing.fields.paidPlan'),
      value: t('invoicing.paidPlanValue', { price: money(planCents(pricing)), n: nf.format(pricing.plan_tokens) }),
    });
  }
  if (data.next_expiry) rows.push({ label: t('invoicing.fields.expiry'), value: t(data.next_expiry.renews ? 'billing.nextRenewal' : 'billing.nextExpiry', { credits: nf.format(data.next_expiry.credits), date: date(data.next_expiry.at, true) }) });
  if (sub?.started_at) rows.push({ label: t('invoicing.fields.since'), value: date(sub.started_at) });
  if (active && sub!.current_period_end) {
    rows.push({
      label: sub!.cancel_at_period_end ? t('invoicing.fields.endsOn') : t('invoicing.fields.nextBilling'),
      value: date(sub!.current_period_end, true),
    });
  }
  if (active && data.overage) {
    rows.push({
      label: t('invoicing.fields.overage'),
      value: t('invoicing.overageValue', { n: nf.format(data.overage.credits), limit: nf.format(sub!.overage_limit), price: money(data.overage.cents) }),
    });
  }
  if (active) rows.push({ label: t('invoicing.fields.nextCharge'), value: `${money(nextCharge)} ${t('invoicing.igv')}` });
  if (sub?.card_label) rows.push({ label: t('invoicing.fields.card'), value: sub.card_label });
  if (sub?.status === 'past_due' && sub.last_error) rows.push({ label: t('invoicing.fields.lastError'), value: <span className="text-red-600 dark:text-red-400">{sub.last_error}</span> });

  return (
    <div className="space-y-6">
      {/* Every charge of the plan: date, month paid, detail and total */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="size-5 text-primary" aria-hidden /> {t('billing.invoices.title')}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className={statusCls}>{status}</Badge>
              {!active && (
                <Button size="sm" onClick={() => setPlanOpen(true)}>
                  <Sparkles className="mr-1.5 size-4" aria-hidden />
                  {t('invoicing.subscribe.button', { price: money(planCents(pricing)) })}
                </Button>
              )}
              <button
                type="button"
                onClick={() => setPlanOpen(true)}
                className="rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                {t('invoicing.title')}
              </button>
            </div>
          </div>
          <CardDescription>{t('invoicing.invoicesHelp')}</CardDescription>
        </CardHeader>
        <CardContent>
          {data.invoices.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('billing.invoices.empty')}</p>
              {!active && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                  <p className="text-sm font-medium">{t('invoicing.subscribe.pitch', { price: money(planCents(pricing)), n: nf.format(pricing.plan_tokens) })}</p>
                  <Button className="mt-3" onClick={() => setPlanOpen(true)}>
                    <Sparkles className="mr-1.5 size-4" aria-hidden />
                    {t('invoicing.subscribe.button', { price: money(planCents(pricing)) })}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th scope="col" className="py-2 pr-4 font-medium">{t('billing.invoices.date')}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{t('invoicing.period')}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{t('billing.invoices.detail')}</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">{t('invoicing.plan')}</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">{t('invoicing.extra')}</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">{t('billing.invoices.total')}</th>
                    <th scope="col" className="py-2 text-right font-medium">{t('invoicing.receipt.column')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100 align-top last:border-0 dark:border-slate-800/60">
                      <td className="py-2.5 pr-4 whitespace-nowrap">{date(inv.created_at, true)}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {inv.period_start && inv.period_end ? `${date(inv.period_start)} – ${date(inv.period_end)}` : '—'}
                      </td>
                      <td className="py-2.5 pr-4">
                        <p className="text-slate-900 dark:text-white">
                          {inv.credits > 0 ? t('billing.invoices.plan', { n: nf.format(inv.credits) }) : t(`billing.invoices.reason.${inv.reason === 'subscription_update' ? 'update' : 'other'}`)}
                        </p>
                        {inv.overage_credits > 0 && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">{t('invoicing.extraCredits', { n: nf.format(inv.overage_credits) })}</p>
                        )}
                        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">{inv.id}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{formatSoles((inv.amount_cents - inv.overage_cents) / 100)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{inv.overage_cents > 0 ? formatSoles(inv.overage_cents / 100) : '—'}</td>
                      <td className="py-2.5 pr-4 text-right font-medium tabular-nums">{formatSoles(inv.amount_cents / 100)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {inv.receipt && (inv.receipt.status === 'accepted' && inv.receipt.number ? (
                          <a
                            href={`/api/billing/receipts/${encodeURIComponent(inv.id)}/pdf`}
                            download
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                          >
                            <FileDown className="size-3.5" aria-hidden />
                            {t(`invoicing.receipt.${inv.receipt.kind === 'factura' ? 'factura' : 'boleta'}`, { number: inv.receipt.number })}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400">{t('invoicing.receipt.processing')}</span>
                        ))}
                        {!inv.receipt && inv.hosted_url && (
                          <a
                            href={inv.hosted_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                          >
                            {t('billing.invoices.view')} <ExternalLink className="size-3" aria-hidden />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t('invoicing.igvNote')}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* The plan with its dates and amounts, subscribe / card / cancel and the billing details */}
      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('invoicing.title')}</DialogTitle>
            <DialogDescription>{t('invoicing.description')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {rows.map((r) => (
                <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-2.5 text-sm dark:border-slate-800/60">
                  <dt className="text-slate-500 dark:text-slate-400">{r.label}</dt>
                  <dd className="text-right font-medium text-slate-900 dark:text-white">{r.value}</dd>
                </div>
              ))}
            </dl>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Subscribe / pay now / change card / cancel: the same card as in Tokens */}
              <SubscriptionCard
                pricing={pricing}
                subscription={sub}
                overage={data.overage}
                ready={data.subscription_ready}
                onChanged={() => void load()}
                culqiPublicKey={data.culqi_public_key ?? null}
                account={account}
                onAccountSaved={() => void load()}
                special={data.special_plan ?? (!active && data.next_special_plan?.payment === 'card' ? data.next_special_plan : null)}
                nextPlan={active ? (data.next_special_plan ?? null) : null}
                backToStandard={!!data.back_to_standard}
              />

              <Card>
                <CardHeader>
                  <CardTitle>{t('billing.account.title')}</CardTitle>
                  <CardDescription>{t('billing.account.description')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Remounts with what was saved in the subscribe dialog. */}
                  <AccountForm key={JSON.stringify(account)} initial={account} onSaved={() => void load()} />
                  {account?.doc_number && (
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      {t('invoicing.receiptTo', { doc: `${DOC_TYPES[account.doc_type as keyof typeof DOC_TYPES]?.label ?? ''} ${account.doc_number}`, name: account.legal_name ?? '' })}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
