'use client';

import { useCallback, useEffect, useState } from 'react';
import type { BillableAction } from '@/lib/billing/pricing';
import type { SubscriptionPricing } from '@/lib/billing/subscription-pricing';
import type { OverageView, SubscriptionView } from './subscription-card';
import type { BillingAccount } from './account-form';
import type { SpecialPlanView } from '@/lib/billing/special-plans';
import type { VenezuelaPricing } from '@/lib/billing/credit-packs';
import type { Market } from '@/lib/workspace/countries';

// What GET /api/billing returns, shared by Settings → Tokens and Settings → Billing.


export interface LedgerRow {
  id: number;
  kind: string;
  credits: number;
  action: string | null;
  note: string | null;
  created_at: string;
}

/** A paid subscription charge: the plan, plus the previous month's extra credits when there were any. */
export interface InvoiceRow {
  id: string;
  created_at: string;
  reason: string | null;
  amount_cents: number;
  currency: string;
  credits: number;
  hosted_url: string | null;
  period_start: string | null;
  period_end: string | null;
  overage_credits: number;
  overage_cents: number;
  /** SUNAT boleta / factura of the charge. */
  receipt: { kind: string; number: string | null; status: string } | null;
}

/** A credit purchase (Venezuela, Mispidi). */
export interface PurchaseRow {
  id: string;
  credits: number;
  amount_cents: number;
  currency: string;
  plan_days: number;
  status: string;
  created_at: string;
  paid_at: string | null;
  /** Made in test mode (Mispidi's sandbox). */
  test: boolean;
  /** Mispidi's receipt (paid purchases). */
  receipt: PurchaseReceipt | null;
}

/** Proof of payment from Mispidi: who paid, how much in Bs, bank reference, link. */
export interface PurchaseReceipt {
  transaction_id: string | null;
  payer: string | null;
  document: string | null;
  method: string | null;
  bank: string | null;
  reference: string | null;
  amount_ves: number | null;
  bcv_rate: number | null;
  date: string | null;
  url: string | null;
}

export interface VenezuelaBilling {
  pricing: VenezuelaPricing;
  /** Mispidi's keys are set. */
  ready: boolean;
  /** Mispidi's sandbox keys are set: ?test=true pays in test mode (certification). */
  test_ready: boolean;
  purchases: PurchaseRow[];
}

export interface BillingData {
  /** Peru (monthly plan, Culqi) or Venezuela (prepaid credits, Mispidi). */
  market: Market;
  /** Has the paid plan now. */
  paid: boolean;
  /** Venezuela: the paid plan bought with credits lasts until then. */
  paid_until: string | null;
  venezuela: VenezuelaBilling | null;
  plan: { id: string; name: string; price: number };
  balance: number;
  next_expiry: { at: string; credits: number; renews?: boolean } | null;
  settings: {
    currency: string;
    expiry_months: number;
    action_costs: Record<BillableAction, number>;
    low_credit_threshold: number;
    enforce: boolean;
  };
  subscription: SubscriptionView | null;
  overage: OverageView | null;
  invoices: InvoiceRow[];
  subscription_pricing: SubscriptionPricing;
  special_plan?: SpecialPlanView | null;
  next_special_plan?: SpecialPlanView | null;
  back_to_standard?: boolean;
  subscription_ready: boolean;
  culqi_public_key?: string | null;
  account: BillingAccount | null;
  ledger: LedgerRow[];
  usage_month: Record<string, number>;
}

export function useBillingData() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    const res = await fetch('/api/billing', { cache: 'no-store' }).catch(() => null);
    if (res?.ok) setData((await res.json()) as BillingData);
    setLoading(false);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);
  return { data, loading, load };
}
