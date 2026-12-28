"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CreditCard, Gift, Sparkles } from "lucide-react";
import { SpotlightCard } from "@/components/marketing/spotlight-card";
import { useI18n, useLocalePath } from "@/i18n/client";
import type { PublicPricing } from "@/lib/billing/plans";
import { formatSoles } from "@/lib/billing/plans";
import { formatPlanCents, igvBreakdown, planCents } from "@/lib/billing/subscription-pricing";
import { PACK_STEP, formatUsd } from "@/lib/billing/credit-packs";
import { FREE_ACTIVE_AUTOMATIONS } from "@/lib/billing/accounts-model";
import { OPEN_MARKETS, isOpenMarket, type Market } from "@/lib/workspace/countries";
import { cn } from "@/lib/utils";

/** Integrations included in every plan (each links to its page). */
const INTEGRATIONS: { name: string; slug: string }[] = [
  { name: "TikTok", slug: "tiktok" },
  { name: "Google Calendar", slug: "google-calendar" },
  { name: "Calendly", slug: "calendly" },
  { name: "WooCommerce", slug: "woocommerce" },
  { name: "VTEX", slug: "vtex" },
  { name: "PrestaShop", slug: "prestashop" },
  { name: "Odoo", slug: "odoo" },
  { name: "Zoho CRM", slug: "zoho-crm" },
  { name: "API", slug: "api" },
  { name: "MCP", slug: "mcp" },
];

/** Picture of a plan (set in the admin panel). */
function PlanImage({ src, alt }: { src: string | null; alt: string }) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plan picture from storage
    <img src={src} alt={alt} loading="lazy" className="-mx-1 mb-1 aspect-[16/9] w-[calc(100%+0.5rem)] rounded-xl border border-[var(--m-border-primary)]/60 object-cover" />
  );
}

function Integrations({ label }: { label: string }) {
  const lp = useLocalePath();
  return (
    <li className="flex items-start gap-2">
      <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
      <span>
        {label}{" "}
        {INTEGRATIONS.map((i, n) => (
          <span key={i.slug}>
            <Link href={lp(`/integrations/${i.slug}`)} className="font-semibold text-[var(--m-text-secondary)] underline decoration-dotted underline-offset-2 hover:text-emerald-400">
              {i.name}
            </Link>
            {n < INTEGRATIONS.length - 1 ? ", " : ""}
          </span>
        ))}
      </span>
    </li>
  );
}

/** The plan(s) plus the AI tokens card. Used on the home page and on /pricing. */
export function PricingCards({ pricing }: { pricing: PublicPricing }) {
  const { t } = useI18n();
  const { credits } = pricing;
  // Peru: the monthly plan in soles (Culqi). Venezuela: prepaid credits in US$ (Mispidi).
  const plan = pricing.subscription;
  const ve = pricing.venezuela;
  const commentCost = credits.costs.find((c) => c.action === "comment_reply")?.credits ?? 0;
  const [market, setMarket] = useState<Market>("PE");
  useEffect(() => {
    // ?pais=venezuela opens the Venezuelan prices (links from Venezuelan pages and ads).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL
    if (isOpenMarket("VE") && new URLSearchParams(window.location.search).get("pais") === "venezuela") setMarket("VE");
  }, []);
  const isVe = market === "VE";
  // The two buttons float at the bottom of the screen while the plans are in view.
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="space-y-6 pb-20">
    {/* Only with more than one open market (Venezuela is paused). */}
    {OPEN_MARKETS.length > 1 && (
    <div role="radiogroup" aria-label={t("mktPlans.country.label")} className="mx-auto flex w-fit items-center gap-1 rounded-full border border-[var(--m-border-primary)] p-1">
      {OPEN_MARKETS.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={market === m}
          onClick={() => setMarket(m)}
          className={cn(
            "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
            market === m ? "bg-emerald-500 text-slate-950" : "text-[var(--m-text-secondary)] hover:text-[var(--m-text-heading)]",
          )}
        >
          {t(`mktPlans.country.${m}`)}
        </button>
      ))}
    </div>
    )}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
      {pricing.plans.map((plan) => (
        <SpotlightCard
          key={plan.id}
          interactive={true}
          className="border-emerald-500/50 shadow-lg shadow-emerald-950/5 relative"
          glowColor="rgba(16, 185, 129, 0.15)"
        >
          <div className="space-y-6 flex flex-col justify-between h-full">
            <div className="space-y-4">
              <PlanImage src={pricing.images.free} alt={plan.name} />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--m-text-tertiary)] uppercase tracking-widest">{plan.name}</span>
                <span className="bg-emerald-500 text-slate-950 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full tracking-wider">
                  {t("mktPlans.plan.badge")}
                </span>
              </div>
              <h3 className="text-sm text-[var(--m-text-secondary)] font-semibold">{t("mktPlans.plan.tagline")}</h3>
              <p className="text-xs leading-relaxed text-[var(--m-text-tertiary)]">{t("mktPlans.plan.description")}</p>
              <div className="flex items-baseline gap-1.5 py-2 border-y border-[var(--m-border-primary)]/50">
                <span className="text-4xl font-extrabold text-[var(--m-text-heading)]">{isVe ? formatUsd(Math.round(plan.price * 100)).replace(".00", "") : formatSoles(plan.price)}</span>
                <span className="text-xs text-[var(--m-text-muted)]">{t("mktPlans.plan.period")}</span>
              </div>
              {credits.welcome > 0 && (
                <p className="flex items-center gap-3 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.15)]">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                    <Gift className="size-4" aria-hidden />
                  </span>
                  {t("mktPlans.tokens.welcome", { n: credits.welcome.toLocaleString("en-US") })}
                </p>
              )}
              <ul className="space-y-2.5 text-xs text-[var(--m-text-tertiary)]">
                <li className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t("mktPlans.plan.accounts")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t("mktPlans.plan.automationsLimit", { n: FREE_ACTIVE_AUTOMATIONS })}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t("mktPlans.plan.broadcasts")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t("mktPlans.plan.mcp")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t("mktPlans.plan.store")}</span>
                </li>
                <Integrations label={t("mktPlans.plan.integrations")} />
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{t(`mktPlans.features.${f}`, { cost: commentCost })}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2">
              <p className="text-[10px] text-[var(--m-text-muted)] text-center">{t("mktPlans.plan.note")}</p>
            </div>
          </div>
        </SpotlightCard>
      ))}

      <SpotlightCard interactive={true} className="border-[var(--m-border-primary)]/85" glowColor="rgba(148, 163, 184, 0.08)">
        <div className="space-y-6 flex flex-col justify-between h-full">
          {isVe ? (
            <>
          <div className="space-y-4">
            <PlanImage src={pricing.images.paid} alt={t("mktPlans.ve.name")} />
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--m-text-tertiary)] uppercase tracking-widest">
              <Sparkles className="size-3.5 text-emerald-400" /> {t("mktPlans.ve.name")}
            </span>
            <h3 className="text-sm text-[var(--m-text-secondary)] font-semibold">{t("mktPlans.ve.tagline")}</h3>
            <p className="text-xs leading-relaxed text-[var(--m-text-tertiary)]">{t("mktPlans.ve.description", { days: ve.plan_days, n: PACK_STEP.toLocaleString("en-US") })}</p>
            <div className="flex items-baseline gap-1.5 py-2 border-y border-[var(--m-border-primary)]/50">
              <span className="text-4xl font-extrabold text-[var(--m-text-heading)]">{formatUsd(ve.price_cents)}</span>
              <span className="text-xs text-[var(--m-text-muted)]">{t("mktPlans.ve.per", { n: PACK_STEP.toLocaleString("en-US") })}</span>
            </div>
            <ul className="space-y-2.5 text-xs text-[var(--m-text-tertiary)]">
              {[
                ...(ve.plan_days > 0 ? [t("mktPlans.ve.days", { days: ve.plan_days, n: PACK_STEP.toLocaleString("en-US") })] : []),
                t("mktPlans.ve.noExpiry"),
                t("mktPlans.sub.accounts"),
                t("mktPlans.sub.automations"),
                t("mktPlans.sub.broadcasts"),
                t("mktPlans.sub.store"),
                t("mktPlans.sub.playground"),
                t("mktPlans.sub.mcp"),
                t("mktPlans.ve.step", { n: PACK_STEP.toLocaleString("en-US") }),
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
              <Integrations label={t("mktPlans.sub.integrations")} />
            </ul>
          </div>
          <div className="pt-2">
            <div className="space-y-1 text-[10px] text-[var(--m-text-muted)] leading-relaxed">
              <p>{t("mktPlans.ve.renews")}</p>
              <p>{t("mktPlans.ve.payment")}</p>
            </div>
          </div>
            </>
            ) : (
            <>
          <div className="space-y-4">
            <PlanImage src={pricing.images.paid} alt={t("mktPlans.tokens.name")} />
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--m-text-tertiary)] uppercase tracking-widest">
              <Sparkles className="size-3.5 text-emerald-400" /> {t("mktPlans.tokens.name")}
            </span>
            <h3 className="text-sm text-[var(--m-text-secondary)] font-semibold">{t("mktPlans.tokens.tagline")}</h3>
            <p className="text-xs leading-relaxed text-[var(--m-text-tertiary)]">{t("mktPlans.sub.description", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") })}</p>
            <div className="flex items-baseline gap-1.5 py-2 border-y border-[var(--m-border-primary)]/50">
              <span className="text-4xl font-extrabold text-[var(--m-text-heading)]">{formatPlanCents(planCents(plan))}</span>
              <span className="text-xs text-[var(--m-text-muted)]">{t("mktPlans.sub.perMonth", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") })}</span>
            </div>
            <p className="-mt-2 text-[10px] text-[var(--m-text-muted)]">
              {t("mktPlans.sub.breakdown", { base: formatPlanCents(igvBreakdown(planCents(plan)).base), igv: formatPlanCents(igvBreakdown(planCents(plan)).igv) })}
            </p>
            <ul className="space-y-2.5 text-xs text-[var(--m-text-tertiary)]">
              {[
                t("mktPlans.sub.credits", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") }),
                t("mktPlans.sub.accounts"),
                t("mktPlans.sub.automations"),
                t("mktPlans.sub.broadcasts"),
                t("mktPlans.sub.store"),
                t("mktPlans.sub.playground"),
                t("mktPlans.sub.mcp"),
                t("mktPlans.sub.extra", { price: formatPlanCents(Math.round(plan.step_price * 100)), n: plan.step_tokens.toLocaleString("en-US") }),
                t("mktPlans.sub.limit"),
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
              <Integrations label={t("mktPlans.sub.integrations")} />
            </ul>
          </div>
          <div className="pt-2">
            <div className="space-y-1 text-[10px] text-[var(--m-text-muted)] leading-relaxed">
              <p>{t("mktPlans.sub.renews")}</p>
              <p>{t("mktPlans.sub.payment")}</p>
            </div>
          </div>
            </>
            )}
        </div>
      </SpotlightCard>
    </div>
    <div
      aria-hidden={!inView}
      inert={!inView}
      className={`fixed inset-x-0 bottom-0 z-40 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-300 motion-reduce:transition-none ${inView ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"}`}
    >
      <div className="mx-auto grid max-w-xl grid-cols-2 gap-2 rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-primary)]/90 p-2 shadow-2xl backdrop-blur">
        <Link
          href="/signup"
          className="flex items-center justify-center rounded-xl border border-emerald-500/50 px-3 py-3 text-center text-xs font-bold text-emerald-400 transition-colors hover:bg-emerald-500/10"
        >
          {t("mktPlans.plan.cta")}
        </Link>
        <Link
          href={isVe ? "/signup?pais=venezuela" : "/subscribe"}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-3 text-center text-xs font-bold text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.2)] transition-colors hover:bg-emerald-400"
        >
          <CreditCard className="size-3.5 shrink-0" aria-hidden />
          {isVe ? t("mktPlans.ve.cta", { price: formatUsd(ve.price_cents), n: PACK_STEP.toLocaleString("en-US") }) : t("mktPlans.sub.cta", { price: formatPlanCents(planCents(plan)) })}
        </Link>
      </div>
    </div>
    </div>
  );
}

/** Free, with or without credits (mktPlans.costs.freeRows). */
const FREE_ROWS = ["r1", "r2", "r3", "r4", "r5", "r6"] as const;

/** What each AI action costs, from the billing settings, and what is free. */
export function TokenCosts({ pricing }: { pricing: PublicPricing }) {
  const { t } = useI18n();
  const freeRows = FREE_ROWS.map((k) => t(`mktPlans.costs.freeRows.${k}`));
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold text-[var(--m-text-heading)]">{t("mktPlans.costs.title")}</h2>
        <p className="text-xs text-[var(--m-text-tertiary)]">{t("mktPlans.costs.subtitle")}</p>
      </div>
      <div className="rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-secondary)]/10 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--m-border-primary)] bg-[var(--m-bg-secondary)]/40 text-[var(--m-text-secondary)] font-bold">
              <th className="p-4">{t("mktPlans.costs.action")}</th>
              <th className="p-4 text-right">{t("mktPlans.costs.cost")}</th>
            </tr>
          </thead>
          <tbody>
            {pricing.credits.costs.filter((c) => c.credits > 0).map((c) => (
              <tr key={c.action} className="border-b border-[var(--m-border-primary)]/50 last:border-0">
                <td className="p-4 font-semibold text-[var(--m-text-secondary)]">{t(`billing.costs.${c.action}`)}</td>
                <td className="p-4 text-right text-emerald-400 font-semibold">{t("billing.costs.unit", { n: c.credits })}</td>
              </tr>
            ))}
            <tr className="border-b border-[var(--m-border-primary)] bg-[var(--m-bg-secondary)]/40">
              <th colSpan={2} scope="colgroup" className="p-4 text-[var(--m-text-secondary)] font-bold">{t("mktPlans.costs.freeTitle")}</th>
            </tr>
            {freeRows.map((row) => (
              <tr key={row} className="border-b border-[var(--m-border-primary)]/50 last:border-0">
                <td className="p-4 font-semibold text-[var(--m-text-secondary)]">{row}</td>
                <td className="p-4 text-right text-emerald-400 font-semibold">{t("billing.costs.free")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[var(--m-text-muted)] text-center leading-relaxed">{t("mktPlans.costs.free")}</p>
      <p className="text-[11px] text-[var(--m-text-muted)] text-center leading-relaxed">{t("mktPlans.metaFees")}</p>
    </div>
  );
}
