"use client";

import Link from "next/link";
import { Check, CreditCard, Gift, Sparkles } from "lucide-react";
import { SpotlightCard } from "@/components/marketing/spotlight-card";
import { useI18n, useLocalePath } from "@/i18n/client";
import type { PublicPricing } from "@/lib/billing/plans";
import { formatMoney } from "@/lib/regions";
import { formatPlanCents, igvBreakdown, planCents, pricingForProvider } from "@/lib/billing/subscription-pricing";

/** Integrations included in every plan (each links to its page). */
const INTEGRATIONS: { name: string; slug: string }[] = [
  { name: "Google Calendar", slug: "google-calendar" },
  { name: "Calendly", slug: "calendly" },
  { name: "WooCommerce", slug: "woocommerce" },
  { name: "VTEX", slug: "vtex" },
  { name: "PrestaShop", slug: "prestashop" },
  { name: "Odoo", slug: "odoo" },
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
  // Whasalia sells in Peru: the plan in soles (Culqi).
  const plan = pricingForProvider(pricing.subscription, "culqi");

  return (
    <div className="space-y-6">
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
                <span className="text-4xl font-extrabold text-[var(--m-text-heading)]">{formatMoney(plan.price, pricing.currency)}</span>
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
                    <span>{t(`mktPlans.features.${f}`)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3 pt-2">
              <Link
                href="/signup"
                className="w-full py-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
              >
                {t("mktPlans.plan.cta")}
              </Link>
              <p className="text-[10px] text-[var(--m-text-muted)] text-center">{t("mktPlans.plan.note")}</p>
            </div>
          </div>
        </SpotlightCard>
      ))}

      <SpotlightCard interactive={true} className="border-[var(--m-border-primary)]/85" glowColor="rgba(148, 163, 184, 0.08)">
        <div className="space-y-6 flex flex-col justify-between h-full">
          <div className="space-y-4">
            <PlanImage src={pricing.images.paid} alt={t("mktPlans.tokens.name")} />
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--m-text-tertiary)] uppercase tracking-widest">
              <Sparkles className="size-3.5 text-emerald-400" /> {t("mktPlans.tokens.name")}
            </span>
            <h3 className="text-sm text-[var(--m-text-secondary)] font-semibold">{t("mktPlans.tokens.tagline")}</h3>
            <p className="text-xs leading-relaxed text-[var(--m-text-tertiary)]">{t("mktPlans.sub.description", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") })}</p>
            <div className="flex items-baseline gap-1.5 py-2 border-y border-[var(--m-border-primary)]/50">
              <span className="text-4xl font-extrabold text-[var(--m-text-heading)]">{formatPlanCents(planCents(plan), plan.currency)}</span>
              <span className="text-xs text-[var(--m-text-muted)]">{t("mktPlans.sub.perMonth", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") })}</span>
            </div>
            <p className="-mt-2 text-[10px] text-[var(--m-text-muted)]">
              {t("mktPlans.sub.breakdown", { base: formatPlanCents(igvBreakdown(planCents(plan)).base, plan.currency), igv: formatPlanCents(igvBreakdown(planCents(plan)).igv, plan.currency) })}
            </p>
            <ul className="space-y-2.5 text-xs text-[var(--m-text-tertiary)]">
              {[
                t("mktPlans.sub.credits", { n: pricing.subscription.plan_tokens.toLocaleString("en-US") }),
                t("mktPlans.sub.accounts"),
                t("mktPlans.sub.broadcasts"),
                t("mktPlans.sub.store"),
                t("mktPlans.sub.playground"),
                t("mktPlans.sub.mcp"),
                t("mktPlans.sub.extra", { price: formatPlanCents(Math.round(plan.step_price * 100), plan.currency), n: plan.step_tokens.toLocaleString("en-US") }),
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
          <div className="space-y-3 pt-2">
            <Link
              href="/subscribe"
              className="w-full py-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
            >
              <CreditCard className="size-3.5" aria-hidden />
              {t("mktPlans.sub.cta", { price: formatPlanCents(planCents(plan), plan.currency) })}
            </Link>
            <div className="space-y-1 text-[10px] text-[var(--m-text-muted)] leading-relaxed">
              <p>{t("mktPlans.sub.renews")}</p>
              <p>{t("mktPlans.sub.payment")}</p>
            </div>
          </div>
        </div>
      </SpotlightCard>
    </div>
    </div>
  );
}

/** What each AI action costs, from the billing settings. */
export function TokenCosts({ pricing }: { pricing: PublicPricing }) {
  const { t } = useI18n();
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
            {pricing.credits.costs.map((c) => (
              <tr key={c.action} className="border-b border-[var(--m-border-primary)]/50 last:border-0">
                <td className="p-4 font-semibold text-[var(--m-text-secondary)]">{t(`billing.costs.${c.action}`)}</td>
                <td className="p-4 text-right text-emerald-400 font-semibold">{t("billing.costs.unit", { n: c.credits })}</td>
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
