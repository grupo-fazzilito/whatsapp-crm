import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCard, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { hasRole } from "@/lib/workspace/constants";
import { getLocale, getT } from "@/i18n/server";
import { localizedPath } from "@/i18n/marketing-routes";
import { getPublicPricing } from "@/lib/billing/settings";
import { formatPlanCents, igvBreakdown, planCents, pricingForProvider } from "@/lib/billing/subscription-pricing";
import { SUBSCRIBE_PATH, withNext } from "@/lib/billing/checkout-path";
import { AuthLogo } from "@/components/auth/auth-logo";

export const metadata: Metadata = { title: "Suscribirme · Whasalia" };

/**
 * "Suscribirme" on the pricing page. Signed in: straight to Billing with the
 * card window opening by itself. Otherwise: create an account or sign in,
 * with the steps explained, and then the same Billing page.
 */
export default async function SubscribePage() {
  const user = await getSessionUser();
  const ctx = user ? await getWorkspaceContext() : null;
  if (user && !ctx) redirect(withNext("/welcome", SUBSCRIBE_PATH));
  if (ctx && hasRole(ctx.role, "admin")) redirect(SUBSCRIBE_PATH);

  const [t, locale, pricing] = await Promise.all([getT(), getLocale(), getPublicPricing("pe")]);
  const plan = pricingForProvider(pricing.subscription, "culqi");
  const cents = planCents(plan);
  const money = (c: number) => formatPlanCents(c, plan.currency);
  const { base, igv } = igvBreakdown(cents);
  const price = money(cents);
  const image = pricing.images.paid;

  return (
    <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-6 px-4 py-12 min-h-[calc(100dvh-4rem)]">
      <AuthLogo />
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-glass)] shadow-[var(--m-shadow-card)] backdrop-blur-xl">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element -- plan picture from storage
          <img src={image} alt={t("subscribePage.product")} className="aspect-[16/9] w-full object-cover" />
        )}
        <div className="space-y-5 p-6">
          <div>
            <h1 className="text-xl font-bold text-[var(--m-text-heading)]">{t("subscribePage.title")}</h1>
            <p className="mt-1 text-xs text-[var(--m-text-tertiary)]">{t("subscribePage.subtitle")}</p>
          </div>

          {/* The product: picture, name, description, price */}
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-bold text-[var(--m-text-heading)]">{t("subscribePage.product")}</h2>
              <p className="shrink-0 text-2xl font-extrabold text-[var(--m-text-heading)]">
                {price} <span className="text-xs font-normal text-[var(--m-text-muted)]">{t("subscribePage.perMonth")}</span>
              </p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--m-text-secondary)]">{t("subscribePage.productDesc", { n: plan.plan_tokens.toLocaleString("en-US") })}</p>
            <p className="mt-2 text-[11px] text-[var(--m-text-muted)]">{t("subscribePage.breakdown", { base: money(base), igv: money(igv) })}</p>
          </div>

          {ctx ? (
            <>
              <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">{t("subscribePage.notAdmin")}</p>
              <Link href="/dashboard" className="flex h-10 w-full items-center justify-center rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400">
                {t("subscribePage.goDashboard")}
              </Link>
            </>
          ) : (
            <>
              <div>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--m-text-secondary)]">{t("subscribePage.howTitle")}</h2>
                <ol className="space-y-2">
                  {[1, 2, 3, 4].map((n) => (
                    <li key={n} className="flex gap-3 text-xs text-[var(--m-text-tertiary)]">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-slate-950">{n}</span>
                      <span className="pt-0.5">{t(`subscribePage.step${n}` as Parameters<typeof t>[0], { price })}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Link href={withNext("/signup", SUBSCRIBE_PATH)} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400">
                  <UserPlus className="size-4" aria-hidden /> {t("subscribePage.create")}
                </Link>
                <Link href={withNext("/login", SUBSCRIBE_PATH)} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--m-border-primary)] text-xs font-bold text-[var(--m-text-primary)] hover:bg-[var(--m-bg-secondary)]/40">
                  <LogIn className="size-4" aria-hidden /> {t("subscribePage.login")}
                </Link>
              </div>
            </>
          )}

          <div className="space-y-1.5 border-t border-[var(--m-border-primary)]/50 pt-4 text-[11px] text-[var(--m-text-muted)]">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-400" aria-hidden /> <CreditCard className="size-3.5 text-emerald-400" aria-hidden /> {t("subscribePage.secure")}
            </p>
            <p>
              {t("subscribePage.legal", { terms: "§T§", refund: "§R§" })
                .split(/(§T§|§R§)/)
                .map((part, i) =>
                  part === "§T§" ? (
                    <Link key={i} href={localizedPath(locale, "/terms-and-conditions")} className="underline underline-offset-2 hover:text-emerald-400">{t("subscribePage.terms")}</Link>
                  ) : part === "§R§" ? (
                    <Link key={i} href={localizedPath(locale, "/refund-policy")} className="underline underline-offset-2 hover:text-emerald-400">{t("subscribePage.refund")}</Link>
                  ) : (
                    part
                  ),
                )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
