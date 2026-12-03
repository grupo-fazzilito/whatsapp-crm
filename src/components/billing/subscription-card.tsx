'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CreditCard, Loader2, PartyPopper, Repeat, Save, Settings2, XCircle } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { defaultOverageLimit, formatPlanCents, planCents, type SubscriptionPricing } from '@/lib/billing/subscription-pricing';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { culqi3DS, culqiCardToken, culqiDeviceId, type Culqi3DSResult } from './culqi-checkout';
import { OverageLimit } from './overage-limit';
import { AccountForm, accountComplete, type BillingAccount } from './account-form';
import { trackPurchase } from '@/components/analytics/events';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAuth } from '@/hooks/use-auth';
import { wizardDue } from '@/lib/workspace/onboarding';
import { endCheckout, startCheckout } from '@/lib/billing/checkout-mode';
import type { SpecialPlanView } from '@/lib/billing/special-plans';

export interface SubscriptionView {
  tokens: number;
  price_cents: number;
  currency: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  overage_limit: number;
  card_label?: string | null;
  last_error?: string | null;
  started_at?: string | null;
  /** 'culqi' (card) or 'manual' (transfer, special plans). */
  provider?: string;
}

export interface OverageView {
  limit: number;
  credits: number;
  cents: number;
}

const ACTIVE = new Set(['active', 'trialing', 'past_due']);

/**
 * Settings → Billing: the plan (S/ 39.90 for 2,000 credits a month, unlimited
 * accounts), the extra-credit limit, and the card / cancellation. Peru: Culqi
 * (card saved through Culqi Checkout, charged by us).
 */
export function SubscriptionCard({
  pricing,
  subscription,
  overage,
  ready,
  isAdmin = true,
  onChanged,
  culqiPublicKey = null,
  account = null,
  onAccountSaved,
  special = null,
  nextPlan = null,
  backToStandard = false,
  planToken = null,
}: {
  pricing: SubscriptionPricing;
  subscription: SubscriptionView | null;
  overage: OverageView | null;
  ready: boolean;
  isAdmin?: boolean;
  onChanged: () => void;
  culqiPublicKey?: string | null;
  /** Culqi needs the billing details (document, address, city, phone): asked in a dialog on «Subscribe» when missing. */
  account?: BillingAccount | null;
  onAccountSaved?: () => void;
  /** The special plan it pays (or may subscribe to): its name, no limit on extra credits. */
  special?: SpecialPlanView | null;
  /** The special plan it moves to at the next renewal. */
  nextPlan?: SpecialPlanView | null;
  backToStandard?: boolean;
  /** Subscribing from a special plan's hidden link. */
  planToken?: string | null;
}) {
  const { t, locale } = useI18n();
  const active = !!subscription && ACTIVE.has(subscription.status);
  const savedLimit = active ? subscription!.overage_limit : defaultOverageLimit(pricing);
  const [limit, setLimit] = useState<number>(savedLimit);
  const [busy, setBusy] = useState<'subscribe' | 'limit' | 'card' | 'cancel' | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Details saved in the dialog, used until the parent reloads its own copy.
  const [savedAccount, setSavedAccount] = useState<BillingAccount | null>(null);
  const [askDetails, setAskDetails] = useState<'subscribe' | 'card' | null>(null);
  /** "Your plan is active" notice after the first payment; closing it lets the setup wizard open. */
  const [paidNotice, setPaidNotice] = useState(false);
  const { workspace, role } = useWorkspace();
  const { user, profile } = useAuth();
  const setupPending = !!workspace && wizardDue(workspace.settings, role);
  // New payer: the details already given when the account was created.
  const prefill: BillingAccount | null = payerPrefill(workspace, user?.email ?? null, profile?.full_name ?? user?.user_metadata?.full_name ?? null);
  const payer = savedAccount ?? account;
  const accountReady = accountComplete(payer);
  const money = (cents: number) => formatPlanCents(cents);
  const nf = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-PE');
  // Date and time: the charge happens at that exact moment.
  const date = (iso: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  const price = money(special ? special.price_cents : planCents(pricing));
  // Special plans: transfer-paid ones have no card actions; none has a limit on extra credits.
  const manual = subscription?.provider === 'manual' || (!active && special?.payment === 'manual');
  const unlimited = !!special;
  const extraPrice = money(Math.round(pricing.step_price * 100));

  const fail = async (res: Response) => {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    const key = `subscription.errors.${body.error ?? 'generic'}`;
    const msg = t(key);
    toast.error(msg === key ? t('subscription.errors.generic') : msg);
  };

  /**
   * Culqi: card → token in Culqi's own window, then our server charges it.
   * When the bank asks for 3D Secure, its verification opens here and the
   * same request goes again with the result.
   */
  const culqiAction = async (action: 'subscribe' | 'card' | 'cancel' | 'resume', who: BillingAccount | null = payer) => {
    let token: string | null = null;
    let deviceId: string | null = null;
    const email = who?.email ?? null;
    if (action === 'subscribe' || action === 'card') {
      if (!accountComplete(who)) {
        setAskDetails(action);
        return;
      }
      if (!culqiPublicKey) {
        toast.error(t('subscription.errors.gateway_not_configured'));
        return;
      }
      try {
        token = await culqiCardToken({ publicKey: culqiPublicKey, amountCents: special ? special.price_cents : planCents(pricing), email, title: 'Whasalia' });
      } catch (err) {
        toast.error(err instanceof Error && err.message !== 'culqi_error' && err.message !== 'culqi_script' ? err.message : t('subscription.errors.generic'));
        return;
      }
    }
    setBusy(action === 'resume' ? 'cancel' : action === 'card' ? 'card' : action === 'cancel' ? 'cancel' : 'subscribe');
    if (token && culqiPublicKey) deviceId = await culqiDeviceId(culqiPublicKey);
    const send = (authentication_3ds: Culqi3DSResult | null) =>
      fetch('/api/billing/culqi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, token_id: token, overage_limit: unlimited ? null : limit, device_id: deviceId, authentication_3ds, ...(planToken && action === 'subscribe' ? { plan_token: planToken } : {}) }),
      });
    let res = await send(null);
    let body = (await res.clone().json().catch(() => ({}))) as { error?: string; detail?: string | null; amount_cents?: number | null };
    if (!res.ok && body.error === 'needs_3ds' && token && culqiPublicKey && body.amount_cents) {
      let auth: Culqi3DSResult;
      try {
        toast.info(t('subscription.culqi.verifying'));
        auth = await culqi3DS({ publicKey: culqiPublicKey, tokenId: token, amountCents: body.amount_cents, email: email ?? '' });
      } catch (err) {
        setBusy(null);
        toast.error(t(err instanceof Error && err.message === 'culqi_3ds_closed' ? 'subscription.culqi.verifyClosed' : 'subscription.culqi.verifyFailed'));
        return;
      }
      res = await send(auth);
      body = (await res.json().catch(() => ({}))) as typeof body;
    }
    setBusy(null);
    if (!res.ok) {
      if (body.error === 'payment_failed' && body.detail) toast.error(body.detail);
      else {
        const key = `subscription.errors.${body.error ?? 'generic'}`;
        const msg = t(key);
        toast.error(msg === key ? t('subscription.errors.generic') : msg);
      }
      return;
    }
    // A charge went through: the first payment of the plan, or a pending one paid with a new card.
    if (action === 'subscribe' || (action === 'card' && subscription?.status === 'past_due'))
      trackPurchase({ value: (special ? special.price_cents : planCents(pricing)) / 100, currency: pricing.currency, item: 'whasalia_monthly' });
    if (action === 'subscribe') setPaidNotice(true);
    else toast.success(t(`subscription.culqi.done.${action === 'card' && subscription?.status === 'past_due' ? 'paid' : action}`));
    onChanged();
  };

  const go = () => culqiAction(subscription?.cancel_at_period_end ? 'resume' : 'subscribe');

  // Came from "Suscribirme" on the pricing page (?subscribe=1): open the payment right away, once.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('subscribe') !== '1') return;
    autoStarted.current = true;
    // Paying first: the setup wizard and the tips wait until this is done.
    startCheckout();
    url.searchParams.delete('subscribe');
    window.history.replaceState(null, '', url);
    if (active && !subscription?.cancel_at_period_end) {
      toast.info(t('subscription.alreadyActive'));
      endCheckout();
      return;
    }
    if (!ready || !isAdmin) {
      endCheckout();
      return;
    }
    // After this render (go() updates state); not cleared, so a remount in dev still opens it once.
    setTimeout(() => void go(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on arrival
  }, []);

  const saveLimit = async () => {
    setBusy('limit');
    const res = await fetch('/api/billing/subscription', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ overage_limit: limit }) });
    setBusy(null);
    if (!res.ok) return fail(res);
    toast.success(t('subscription.overage.saved'));
    onChanged();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Repeat className="size-5 text-primary" aria-hidden /> {t('subscription.title')}
        </CardTitle>
        <CardDescription>{t('subscription.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border p-3">
          <div>
            {special && <p className="text-xs font-semibold uppercase tracking-wide text-primary">{special.name}</p>}
            <p className="text-sm font-medium text-foreground">{t('subscription.plan', { n: nf.format(pricing.plan_tokens) })}</p>
            <p className="text-xs text-muted-foreground">{t('subscription.planIncludes')}</p>
          </div>
          <p className="text-xl font-bold text-foreground">
            {price} <span className="text-sm font-normal text-muted-foreground">{t('subscription.perMonth')}</span>
          </p>
        </div>

        {subscription && (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <p className="font-medium text-foreground">
              {t('subscription.current', { n: nf.format(subscription.tokens), price: money(subscription.price_cents) })}
            </p>
            {active && subscription.card_label && <p className="text-muted-foreground">{t('subscription.culqi.card', { card: subscription.card_label })}</p>}
            <p className="text-muted-foreground">
              {subscription.status === 'past_due'
                ? `${t('subscription.culqi.pastDue')}${subscription.last_error ? ` (${subscription.last_error})` : ''}`
                : !active
                  ? t('subscription.status.canceled')
                  : subscription.cancel_at_period_end && subscription.current_period_end
                    ? t('subscription.status.endsOn', { date: date(subscription.current_period_end) })
                    : subscription.current_period_end
                      ? t('subscription.status.renewsOn', { date: date(subscription.current_period_end) })
                      : t('subscription.status.active')}
            </p>
            {active && overage && (
              <p className="mt-1 text-muted-foreground">
                {overage.credits > 0
                  ? t('subscription.overage.used', { n: nf.format(overage.credits), price: money(overage.cents) })
                  : t('subscription.overage.none')}
              </p>
            )}
          </div>
        )}

        {(nextPlan || backToStandard) && active && (
          <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
            {nextPlan ? t('specialPlan.client.next', { name: nextPlan.name, price: money(nextPlan.price_cents) }) : t('specialPlan.client.backToStandard')}
          </p>
        )}

        {manual ? (
          <p className="text-sm text-muted-foreground">{t('specialPlan.client.manual')}</p>
        ) : !ready ? (
          <p className="text-sm text-muted-foreground">{t('subscription.notReady')}</p>
        ) : (
          <>
            {unlimited ? (
              <p className="text-sm text-muted-foreground">{t('specialPlan.client.unlimited', { price: extraPrice, n: nf.format(pricing.step_tokens) })}</p>
            ) : (
              <OverageLimit pricing={pricing} value={limit} onChange={setLimit} disabled={!isAdmin || !!busy} />
            )}
            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                {active ? (
                  <>
                    {!unlimited && <Button onClick={() => void saveLimit()} disabled={!!busy || limit === savedLimit}>
                      {busy === 'limit' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                      {t('subscription.overage.save')}
                    </Button>}
                    {subscription!.cancel_at_period_end && (
                      <Button variant="outline" onClick={() => void go()} disabled={!!busy}>
                        {busy === 'subscribe' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
                        {t('subscription.resume')}
                      </Button>
                    )}
                  </>
                ) : (
                  <Button onClick={() => void go()} disabled={!!busy}>
                    {busy === 'subscribe' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
                    {t('subscription.subscribe', { price })}
                  </Button>
                )}
                {active && (
                  <Button variant={subscription!.status === 'past_due' ? 'default' : 'outline'} onClick={() => void culqiAction('card')} disabled={!!busy}>
                    {busy === 'card' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
                    {t(subscription!.status === 'past_due' ? 'subscription.culqi.payNow' : 'subscription.culqi.changeCard')}
                  </Button>
                )}
                {active && !subscription!.cancel_at_period_end && (
                  <Button variant="ghost" onClick={() => setConfirmCancel(true)} disabled={!!busy}>
                    {busy === 'cancel' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <XCircle className="size-4" aria-hidden />}
                    {t('subscription.culqi.cancel')}
                  </Button>
                )}
              </div>
            )}
            {!accountReady && !active && <p className="text-xs text-amber-700 dark:text-amber-300">{t('subscription.culqi.needDetails')}</p>}
            <p className="text-xs text-muted-foreground">{t('subscription.culqi.terms')}</p>
          </>
        )}
      </CardContent>
      <ConfirmationDialog
        isOpen={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('subscription.culqi.cancelTitle')}
        description={t('subscription.culqi.cancelBody')}
        confirmText={t('subscription.culqi.cancel')}
        cancelText={t('common.cancel')}
        variant="destructive"
        onConfirm={async () => {
          setConfirmCancel(false);
          await culqiAction('cancel');
        }}
      />
      <Dialog open={!!askDetails} onOpenChange={(open) => !open && setAskDetails(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{askDetails === 'subscribe' ? t('subscription.culqi.step1') : t('subscription.culqi.detailsTitle')}</DialogTitle>
            <DialogDescription>{t('subscription.culqi.detailsBody')}</DialogDescription>
          </DialogHeader>
          <AccountForm
            initial={payer ?? prefill}
            idPrefix="subscribe-billing"
            submitLabel={t('subscription.culqi.detailsContinue')}
            onSaved={(saved) => {
              const next = askDetails;
              setSavedAccount(saved);
              setAskDetails(null);
              onAccountSaved?.();
              // Straight on to Culqi's card window with the details just saved.
              if (next && accountComplete(saved)) {
                if (next === 'subscribe') toast.info(t('subscription.culqi.step2'));
                void culqiAction(next, saved);
              }
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={paidNotice}
        onOpenChange={(open) => {
          if (open) return;
          setPaidNotice(false);
          endCheckout();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PartyPopper className="size-5 text-primary" aria-hidden /> {t('subscription.paidTitle')}
            </DialogTitle>
            <DialogDescription>{t('subscription.paidBody', { price })}</DialogDescription>
          </DialogHeader>
          {setupPending && <p className="text-sm text-muted-foreground">{t('subscription.paidSetupHint')}</p>}
          <Button
            onClick={() => {
              setPaidNotice(false);
              // Ending the payment mode opens the setup wizard by itself (when it is pending).
              endCheckout();
            }}
          >
            {setupPending ? <Settings2 className="size-4" /> : null}
            {setupPending ? t('subscription.paidSetup') : t('subscription.paidOk')}
          </Button>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** Billing details guessed from the business (the person checks and completes them). */
function payerPrefill(ws: { name?: string | null; phone?: string | null; address?: string | null; city?: string | null } | null, email: string | null, person: string | null): BillingAccount | null {
  if (!ws) return null;
  // DNI by default: the receipt goes to the person (with RUC they change it to the company).
  return { doc_type: 1, doc_number: null, legal_name: person?.trim() || ws.name || null, email, address: ws.address ?? null, city: ws.city ?? null, phone: ws.phone ?? null };
}
