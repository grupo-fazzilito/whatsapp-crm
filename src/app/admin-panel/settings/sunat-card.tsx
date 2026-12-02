"use client";

import { useEffect, useState } from "react";
import { FileCheck2, Loader2, PlugZap, RotateCw, Save } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { formatPlanCents } from "@/lib/billing/subscription-pricing";

const inputCls = "w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50";
const labelCls = "block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5";
const ERRORS = new Set(["url", "email", "password", "company_id", "branch_id", "serie_boleta", "serie_factura", "incomplete"]);
const STATUSES = ["accepted", "issued", "pending", "error", "rejected"] as const;

interface Pending {
  invoice_id: string;
  kind: string;
  serie: string;
  numero: number | null;
  status: string;
  total_cents: number;
  last_error: string | null;
  sunat_description: string | null;
  attempts: number;
  created_at: string;
  workspace: string;
}

interface View {
  enabled: boolean;
  ready: boolean;
  url: string;
  email: string;
  password_set: boolean;
  company_id: number | null;
  branch_id: number | null;
  serie_boleta: string;
  serie_factura: string;
  since: string | null;
  counts: Record<string, number>;
  pending: Pending[];
}

/** Platform admin: connection to the shared api-sunat service (boletas and facturas of the plan charges). */
export function SunatCard() {
  const { t, locale } = useI18n();
  const [v, setV] = useState<View | null>(null);
  const [form, setForm] = useState({ url: "", email: "", password: "", company_id: "", branch_id: "", serie_boleta: "", serie_factura: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const apply = (d: View) => {
    setV(d);
    setForm({ url: d.url, email: d.email, password: "", company_id: d.company_id ? String(d.company_id) : "", branch_id: d.branch_id ? String(d.branch_id) : "", serie_boleta: d.serie_boleta, serie_factura: d.serie_factura });
  };

  useEffect(() => {
    fetch("/api/admin/settings/sunat", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && apply(d))
      .catch(() => {});
  }, []);

  if (!v) return <div className="rounded-xl border border-slate-800 bg-slate-900 p-6"><Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} /></div>;

  const call = async (method: "PUT" | "POST", body: object, key: string) => {
    setBusy(key);
    setMsg(null);
    const r = await fetch("/api/admin/settings/sunat", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(null);
    return { ok: r.ok, d };
  };

  const save = async (enabled?: boolean) => {
    const { ok, d } = await call("PUT", { ...form, password: form.password || undefined, ...(enabled === undefined ? {} : { enabled }) }, enabled === undefined ? "save" : "toggle");
    if (!ok) return setMsg({ ok: false, text: ERRORS.has(d.error) ? t(`adminSunat.errors.${d.error}`) : t("common.error") });
    apply(d);
    setMsg({ ok: true, text: t("adminSunat.saved") });
  };

  const test = async () => {
    const { d } = await call("POST", { action: "test" }, "test");
    setMsg(d.ok ? { ok: true, text: t("adminSunat.testOk", { company: d.company ?? "" }) } : { ok: false, text: t("adminSunat.testFail", { error: d.error ?? "" }) });
  };

  const retry = async (invoice_id: string) => {
    const { ok, d } = await call("POST", { action: "retry", invoice_id }, invoice_id);
    if (ok) apply(d);
  };

  const date = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-PE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const field = (k: keyof typeof form, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`sunat-${k}`} className={labelCls}>{t(`adminSunat.fields.${k}`)}</label>
      <input id={`sunat-${k}`} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} className={inputCls} {...extra} />
    </div>
  );

  return (
    <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-6" aria-labelledby="sunat-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="sunat-title" className="flex items-center gap-2 text-sm font-bold text-white">
            <FileCheck2 className="size-4 text-emerald-400" aria-hidden /> {t("adminSunat.title")}
          </h2>
          <p className="mt-1 max-w-xl text-xs text-slate-400">{t("adminSunat.subtitle")}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${v.ready ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-800 text-slate-300"}`}>
          {v.ready ? t("adminSunat.on") : t("adminSunat.off")}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{field("url", { type: "url", placeholder: "https://api-sunat-production.up.railway.app", autoComplete: "off" })}</div>
        {field("email", { type: "email", autoComplete: "off" })}
        <div>
          {field("password", { type: "password", autoComplete: "new-password", placeholder: v.password_set ? t("adminSunat.passwordSet") : "", "aria-describedby": "sunat-password-help" })}
          <p id="sunat-password-help" className="mt-1 text-xs text-slate-400">{t("adminSunat.passwordHelp")}</p>
        </div>
        {field("company_id", { inputMode: "numeric" })}
        {field("branch_id", { inputMode: "numeric" })}
        {field("serie_boleta", { maxLength: 4 })}
        {field("serie_factura", { maxLength: 4 })}
      </div>

      {v.since && <p className="text-xs text-slate-400">{t("adminSunat.since", { date: date(v.since) })}</p>}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => save()} disabled={!!busy} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t("adminSunat.save")}
        </button>
        <button type="button" onClick={test} disabled={!!busy || !v.url || !v.email || !v.password_set} className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          {busy === "test" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PlugZap className="size-4" aria-hidden />} {t("adminSunat.test")}
        </button>
        <button type="button" onClick={() => save(!v.enabled)} disabled={!!busy} className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          {busy === "toggle" && <Loader2 className="size-4 animate-spin" aria-hidden />} {v.enabled ? t("adminSunat.disable") : t("adminSunat.enable")}
        </button>
      </div>

      <div className="space-y-3 border-t border-slate-800 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.receipts")}</h3>
        <ul className="flex flex-wrap gap-2 text-xs">
          {STATUSES.map((s) => (
            <li key={s} className="rounded-lg border border-slate-800 px-2.5 py-1 text-slate-300">
              {t(`adminSunat.status.${s}`)}: <span className="font-bold text-white">{v.counts[s] ?? 0}</span>
            </li>
          ))}
        </ul>
        {v.pending.length > 0 && (
          <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800">
            {v.pending.map((r) => (
              <li key={r.invoice_id} className="flex flex-wrap items-start justify-between gap-2 p-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-white">
                    {r.workspace} · {r.serie}{r.numero ? `-${r.numero}` : ""} · {formatPlanCents(r.total_cents)}
                  </p>
                  <p className="text-slate-400">{t(`adminSunat.status.${r.status}`)} · {date(r.created_at)} · {t("adminSunat.attempts", { n: r.attempts })}</p>
                  {(r.last_error || r.sunat_description) && <p className="break-words text-red-300">{r.sunat_description ?? r.last_error}</p>}
                </div>
                <button type="button" onClick={() => retry(r.invoice_id)} disabled={!!busy} className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                  {busy === r.invoice_id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCw className="size-3.5" aria-hidden />} {t("adminSunat.retry")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
