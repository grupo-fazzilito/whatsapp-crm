"use client";

import { useEffect, useState } from "react";
import { Coins, Loader2, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { BILLABLE_ACTIONS, type BillableAction, type BillingSettings } from "@/lib/billing/pricing";

const inputCls =
  "w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50 transition-colors";
const labelCls = "block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5";

type Culqi = "live" | "test" | null;
type Mispidi = "live" | "test" | null;
const SUB_FIELDS = ["base_price", "plan_tokens", "step_price", "step_tokens"] as const;
const RULE_FIELDS = ["welcome_credits", "expiry_months", "low_credit_threshold"] as const;

/** Platform admin: the monthly plan (Peru, Culqi, soles), Venezuela's prepaid credits (Mispidi, US$) and the credit rules. */
export function BillingCard() {
  const { t } = useI18n();
  const [billing, setBilling] = useState<BillingSettings | null>(null);
  const [culqi, setCulqi] = useState<Culqi>(null);
  const [culqiKeys, setCulqiKeys] = useState<{ test: boolean; live: boolean } | null>(null);
  const [mispidi, setMispidi] = useState<Mispidi>(null);
  const [mispidiTest, setMispidiTest] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (d: { billing: BillingSettings; culqi: Culqi; culqi_keys?: { test: boolean; live: boolean }; mispidi?: Mispidi; mispidi_test?: boolean }) => {
    setCulqiKeys(d.culqi_keys ?? null);
    setBilling(d.billing);
    setCulqi(d.culqi);
    setMispidi(d.mispidi ?? null);
    setMispidiTest(d.mispidi_test === true);
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/settings/billing", { cache: "no-store" }).then(async (res) => {
      if (cancelled) return;
      if (!res.ok) return setError(t("common.error"));
      apply(await res.json());
    });
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (!billing) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        {error ? <p role="alert" className="text-xs text-red-300">{error}</p> : <Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} />}
      </div>
    );
  }

  const toNum = (v: string) => (v === "" ? 0 : Number(v));
  const setRule = (key: (typeof RULE_FIELDS)[number], value: string) => setBilling((b) => (b ? { ...b, [key]: toNum(value) } : b));
  const setSub = (key: (typeof SUB_FIELDS)[number], value: string) => setBilling((b) => (b ? { ...b, subscription: { ...b.subscription, [key]: toNum(value) } } : b));
  const setCost = (a: BillableAction, value: string) => setBilling((b) => (b ? { ...b, action_costs: { ...b.action_costs, [a]: toNum(value) } } : b));

  const save = async () => {
    setError(null);
    setSaving(true);
    const res = await fetch("/api/admin/settings/billing", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ billing }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error ?? t("common.error"));
    apply(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-6" aria-labelledby="billing-admin-title">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-0">
          <h2 id="billing-admin-title" className="text-sm font-bold text-white flex items-center gap-2">
            <Coins className="size-4 text-emerald-400" aria-hidden /> {t("billingAdmin.title")}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t("billingAdmin.subtitle")}</p>
          {culqiKeys && (
            <p className="mt-1 text-[11px] text-slate-500">
              {t("billingAdmin.culqiKeys", { test: t(culqiKeys.test ? "billingAdmin.keySet" : "billingAdmin.keyMissing"), live: t(culqiKeys.live ? "billingAdmin.keySet" : "billingAdmin.keyMissing") })}
            </p>
          )}
        </div>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[11px] font-medium",
            culqi === "live" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300",
          )}
        >
          {t(`billingAdmin.culqi.${culqi ?? "missing"}`)}
        </span>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      <fieldset className="space-y-4">
        <legend className="text-xs font-bold uppercase tracking-wide text-slate-200 mb-3">{t("billingAdmin.sub.title")}</legend>
        <p className="text-xs text-slate-400">{t("billingAdmin.sub.hint")}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SUB_FIELDS.map((k) => (
            <div key={k}>
              <label htmlFor={`bill-sub-${k}`} className={labelCls}>{t(`billingAdmin.sub.${k}`)}</label>
              <input id={`bill-sub-${k}`} type="number" min="0" step={k.endsWith("price") ? "0.01" : "100"} value={billing.subscription[k]} onChange={(e) => setSub(k, e.target.value)} className={inputCls} />
            </div>
          ))}
          <div>
            <label htmlFor="bill-setup-help" className={labelCls}>{t("billingAdmin.setupHelpPrice")}</label>
            <input id="bill-setup-help" type="number" min="0" step="0.01" value={billing.setup_help_price} onChange={(e) => setBilling((b) => (b ? { ...b, setup_help_price: toNum(e.target.value) } : b))} aria-describedby="bill-setup-help-hint" className={inputCls} />
            <p id="bill-setup-help-hint" className="mt-1 text-[11px] text-slate-500">{t("billingAdmin.setupHelpPriceHint")}</p>
          </div>
        </div>
      </fieldset>

      {/* Venezuela: prepaid credits with Mispidi (US$) */}
      <fieldset className="space-y-4 border-t border-slate-800 pt-5">
        <legend className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-200">
          {t("billingAdmin.ve.title")}
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal",
              mispidi === "live" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300",
            )}
          >
            {t(`billingAdmin.ve.mispidi.${mispidi ?? "missing"}`)}
          </span>
          {mispidiTest && (
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal text-sky-300">
              {t("billingAdmin.ve.mispidi.testMode")}
            </span>
          )}
        </legend>
        <p className="text-xs text-slate-400">{t("billingAdmin.ve.hint")}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bill-ve-price" className={labelCls}>{t("billingAdmin.ve.price")}</label>
            <input
              id="bill-ve-price"
              type="number"
              min="0.01"
              step="0.01"
              value={billing.venezuela.price_cents / 100}
              onChange={(e) => setBilling((b) => (b ? { ...b, venezuela: { ...b.venezuela, price_cents: Math.round(toNum(e.target.value) * 100) } } : b))}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="bill-ve-days" className={labelCls}>{t("billingAdmin.ve.days")}</label>
            <input
              id="bill-ve-days"
              type="number"
              min="0"
              step="1"
              value={billing.venezuela.plan_days}
              onChange={(e) => setBilling((b) => (b ? { ...b, venezuela: { ...b.venezuela, plan_days: Math.round(toNum(e.target.value)) } } : b))}
              className={inputCls}
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-slate-800 pt-5">
        <legend className="text-xs font-bold uppercase tracking-wide text-slate-200 mb-3">{t("billingAdmin.rules")}</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {RULE_FIELDS.map((k) => (
            <div key={k}>
              <label htmlFor={`bill-${k}`} className={labelCls}>{t(`billingAdmin.${k === "welcome_credits" ? "welcome" : k === "expiry_months" ? "expiryMonths" : "lowThreshold"}`)}</label>
              <input id={`bill-${k}`} type="number" min="0" step="1" value={billing[k]} onChange={(e) => setRule(k, e.target.value)} className={inputCls} />
            </div>
          ))}
        </div>
        <div>
          <p className={labelCls}>{t("billingAdmin.costs")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {BILLABLE_ACTIONS.map((a) => (
              <div key={a} className="flex items-center gap-2">
                <input id={`bill-cost-${a}`} type="number" min="0" step="0.1" value={billing.action_costs[a]} onChange={(e) => setCost(a, e.target.value)} className={inputCls + " w-20"} />
                <label htmlFor={`bill-cost-${a}`} className="text-xs text-slate-300">{t(`billing.costs.${a}`)}</label>
              </div>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-200">
          <input type="checkbox" checked={billing.enforce} onChange={(e) => setBilling((b) => (b ? { ...b, enforce: e.target.checked } : b))} className="size-4 accent-emerald-500" />
          {t("billingAdmin.enforce")}
        </label>
      </fieldset>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
        {saved ? t("billingAdmin.saved") : t("billingAdmin.save")}
      </button>
    </section>
  );
}
