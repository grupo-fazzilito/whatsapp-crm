"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, ShoppingCart } from "lucide-react";
import { AdminShell } from "../admin-shell";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

interface Purchase {
  id: string;
  business: string;
  owner_email: string | null;
  legal_name: string | null;
  doc_number: string | null;
  credits: number;
  amount_usd: number;
  bcv_rate: number | null;
  amount_ves: number | null;
  status: string;
  created_at: string;
  paid_at: string | null;
}

interface Data {
  month: string;
  purchases: Purchase[];
  totals: { paid: number; credits: number; usd: number };
}

const STATUS_CLS: Record<string, string> = {
  paid: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  pending: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  expired: "bg-slate-500/10 border-slate-500/20 text-slate-400",
  failed: "bg-red-500/10 border-red-500/30 text-red-300",
};

/** Platform admin: Venezuela's credit purchases (Mispidi) by month, and the file for the allied company that invoices them. */
export default function VenezuelaPurchasesPage() {
  const { t, locale } = useI18n();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nf = new Intl.NumberFormat(locale === "en" ? "en-US" : "es-VE");
  const money = (n: number, cur: string) => `${cur} ${n.toLocaleString(locale === "en" ? "en-US" : "es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const date = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-VE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Caracas" }).format(new Date(iso));

  const load = useCallback(async (m: string) => {
    setError(null);
    setData(null);
    const res = await fetch(`/api/admin/ve-purchases?month=${m}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError(t("common.error"));
    setData((await res.json()) as Data);
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch per month
    void load(month);
  }, [month, load]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <ShoppingCart className="size-6 text-emerald-400" aria-hidden /> {t("vePurchasesAdmin.title")}
            </h1>
            <p className="mt-1 text-sm text-slate-400">{t("vePurchasesAdmin.subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="ve-month" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">{t("vePurchasesAdmin.month")}</label>
              <input id="ve-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
            <a href={`/api/admin/ve-purchases?month=${month}&format=csv`}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
              <Download className="size-4" aria-hidden /> {t("vePurchasesAdmin.download")}
            </a>
          </div>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        {!data && !error ? (
          <div className="flex justify-center py-16"><Loader2 className="size-8 animate-spin text-emerald-400" aria-label={t("common.loading")} /></div>
        ) : data ? (
          <>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                [t("vePurchasesAdmin.totals.paid"), nf.format(data.totals.paid)],
                [t("vePurchasesAdmin.totals.credits"), nf.format(data.totals.credits)],
                [t("vePurchasesAdmin.totals.usd"), money(data.totals.usd, "US$")],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60">
                    {["date", "business", "billing", "credits", "usd", "rate", "ves", "status"].map((k) => (
                      <th key={k} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{t(`vePurchasesAdmin.col.${k}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.purchases.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">{t("vePurchasesAdmin.empty")}</td></tr>
                  ) : data.purchases.map((p) => (
                    <tr key={p.id} className="border-b border-slate-800/60 last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-300">{date(p.paid_at ?? p.created_at)}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{p.business}</p>
                        {p.owner_email && <p className="text-[11px] text-slate-500">{p.owner_email}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{p.legal_name || p.doc_number ? `${p.legal_name ?? ""} ${p.doc_number ?? ""}`.trim() : "—"}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-200">{nf.format(p.credits)}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-200">{money(p.amount_usd, "US$")}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-400">{p.bcv_rate ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-200">{p.amount_ves != null ? money(p.amount_ves, "Bs") : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold", STATUS_CLS[p.status] ?? STATUS_CLS.expired)}>{t(`vePurchasesAdmin.status.${p.status in STATUS_CLS ? p.status : "expired"}`)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
