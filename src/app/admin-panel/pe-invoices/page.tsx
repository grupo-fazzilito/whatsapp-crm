"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileCode2, FileText, Loader2, Receipt, RotateCw, Settings2 } from "lucide-react";
import { AdminShell } from "../admin-shell";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { formatPlanCents } from "@/lib/billing/subscription-pricing";

type Status = "accepted" | "issued" | "pending" | "error" | "rejected" | "none";
const STATUSES: Status[] = ["accepted", "issued", "pending", "error", "rejected", "none"];

interface Row {
  invoice_id: string;
  business: string;
  reason: string | null;
  amount_cents: number;
  created_at: string;
  status: Status;
  kind: string | null;
  number: string | null;
  customer: { doc_number: string | null; name: string | null; email: string | null };
  attempts: number;
  error: string | null;
  next_try_at: string | null;
  can_retry: boolean;
  test?: boolean;
}

interface Data {
  month: string;
  enabled: boolean;
  since: string | null;
  rows: Row[];
  counts: Record<string, number>;
  totals: { charges: number; charged_cents: number; accepted: number; accepted_cents: number };
}

const STATUS_CLS: Record<Status, string> = {
  accepted: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  issued: "bg-sky-500/10 border-sky-500/30 text-sky-300",
  pending: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  error: "bg-red-500/10 border-red-500/30 text-red-300",
  rejected: "bg-red-500/10 border-red-500/30 text-red-300",
  none: "bg-slate-500/10 border-slate-500/20 text-slate-400",
};

const limaMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);

/** Superadmin → Facturación Perú: every Peru charge of the month with its SUNAT boleta / factura, retries and files. */
export default function PeruInvoicesPage() {
  const { t, locale } = useI18n();
  const [month, setMonth] = useState(limaMonth);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const loc = locale === "en" ? "en-US" : "es-PE";
  const date = (iso: string) => new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(iso));
  const money = (cents: number) => `S/ ${formatPlanCents(cents)}`;

  const load = useCallback(async (m: string, quiet = false) => {
    setError(null);
    if (!quiet) setData(null);
    const res = await fetch(`/api/admin/pe-invoices?month=${m}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError(t("common.error"));
    setData((await res.json()) as Data);
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch per month
    void load(month);
  }, [month, load]);

  const retry = async (id: string) => {
    setBusy(id);
    const res = await fetch("/api/admin/pe-invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoice_id: id }) }).catch(() => null);
    if (!res?.ok) setError(t("common.error"));
    await load(month, true);
    setBusy(null);
  };

  const rows = useMemo(() => (data ? (filter === "all" ? data.rows : data.rows.filter((r) => r.status === filter)) : []), [data, filter]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Receipt className="size-6 text-emerald-400" aria-hidden /> {t("peInvoicesAdmin.title")}
            </h1>
            <p className="mt-1 text-sm text-slate-400">{t("peInvoicesAdmin.subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="pe-month" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">{t("peInvoicesAdmin.month")}</label>
              <input id="pe-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
            <a href={`/api/admin/pe-invoices?month=${month}&format=csv`}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
              <Download className="size-4" aria-hidden /> {t("peInvoicesAdmin.download")}
            </a>
            <Link href="/admin-panel/settings?tab=sunat"
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
              <Settings2 className="size-4" aria-hidden /> {t("peInvoicesAdmin.settings")}
            </Link>
          </div>
        </div>

        {data && !data.enabled && (
          <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            {t("peInvoicesAdmin.off")}{" "}
            <Link href="/admin-panel/settings?tab=sunat" className="font-semibold underline">{t("peInvoicesAdmin.turnOn")}</Link>
          </p>
        )}
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        {!data && !error ? (
          <div className="flex justify-center py-16"><Loader2 className="size-8 animate-spin text-emerald-400" aria-label={t("common.loading")} /></div>
        ) : data ? (
          <>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              {[
                [t("peInvoicesAdmin.totals.charges"), String(data.totals.charges)],
                [t("peInvoicesAdmin.totals.charged"), money(data.totals.charged_cents)],
                [t("peInvoicesAdmin.totals.accepted"), String(data.totals.accepted)],
                [t("peInvoicesAdmin.totals.acceptedAmount"), money(data.totals.accepted_cents)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>

            <div role="radiogroup" aria-label={t("peInvoicesAdmin.filter")} className="flex flex-wrap gap-1.5">
              {(["all", ...STATUSES] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={filter === s}
                  onClick={() => setFilter(s)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                    filter === s ? "border-emerald-500 bg-emerald-500/15 text-emerald-300" : "border-slate-700 text-slate-400 hover:text-white",
                  )}
                >
                  {t(`peInvoicesAdmin.status.${s}`)} ({s === "all" ? data.rows.length : data.counts[s] ?? 0})
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60">
                    {["date", "business", "customer", "receipt", "total", "status", "actions"].map((k) => (
                      <th key={k} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{t(`peInvoicesAdmin.col.${k}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">{t("peInvoicesAdmin.empty")}</td></tr>
                  ) : rows.map((r) => (
                    <tr key={r.invoice_id} className="border-b border-slate-800/60 align-top last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-300">{date(r.created_at)}</td>
                      <td className="px-4 py-3 font-semibold text-white">{r.business}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {r.customer.name || r.customer.doc_number ? (
                          <>
                            <p>{r.customer.name ?? "—"}</p>
                            {r.customer.doc_number && <p className="text-[11px] text-slate-500">{r.customer.doc_number}</p>}
                          </>
                        ) : <span className="text-amber-300">{t("peInvoicesAdmin.noBillingData")}</span>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-200">
                        {r.kind ? <p>{t(`peInvoicesAdmin.kind.${r.kind === "factura" ? "factura" : "boleta"}`)}</p> : <p className="text-slate-500">—</p>}
                        {r.number && <p className="font-mono text-xs text-slate-400">{r.number}</p>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-200">{money(r.amount_cents)}</td>
                      <td className="max-w-xs px-4 py-3">
                        <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold", STATUS_CLS[r.status])}>{t(`peInvoicesAdmin.status.${r.status}`)}</span>
                        {r.test && <span className="ml-1 whitespace-nowrap rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">{t("peInvoicesAdmin.test")}</span>}
                        {r.attempts > 0 && r.status !== "accepted" && <p className="mt-1 text-[11px] text-slate-500">{t("peInvoicesAdmin.attempts", { n: r.attempts })}{r.next_try_at ? ` · ${t("peInvoicesAdmin.nextTry", { date: date(r.next_try_at) })}` : ""}</p>}
                        {r.error && r.status !== "accepted" && <p className="mt-1 break-words text-[11px] text-red-300">{r.error}</p>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {r.status === "accepted" ? (
                            ([["pdf", FileText], ["xml", FileCode2], ["cdr", Download]] as const).map(([f, Icon]) => (
                              <a key={f} href={`/api/admin/pe-invoices/${encodeURIComponent(r.invoice_id)}/${f}`}
                                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                                <Icon className="size-3.5" aria-hidden /> {f.toUpperCase()}
                              </a>
                            ))
                          ) : r.can_retry ? (
                            <button type="button" onClick={() => retry(r.invoice_id)} disabled={!!busy}
                              className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                              {busy === r.invoice_id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCw className="size-3.5" aria-hidden />}
                              {t(r.status === "none" ? "peInvoicesAdmin.issue" : "peInvoicesAdmin.retry")}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500">{r.test && data.enabled ? t("peInvoicesAdmin.testInProduction") : r.status === "none" ? t(data.enabled ? "peInvoicesAdmin.beforeSince" : "peInvoicesAdmin.offShort") : "—"}</span>
                          )}
                        </div>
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
