"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, CheckCircle2, FileCheck2, Loader2, PlugZap, Receipt, Save, Settings2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SunatCompanyCard, type SunatCompany } from "./sunat-company-card";

const inputCls = "w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50";
const labelCls = "block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5";
const btnCls = "flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400";
const ERRORS = new Set(["url", "email", "password", "company_id", "branch_id", "serie_boleta", "serie_factura", "incomplete"]);
const STATUSES = ["accepted", "issued", "pending", "error", "rejected"] as const;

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
}

type Msg = { ok: boolean; text: string } | null;

async function send(method: "PUT" | "POST", body: object) {
  const r = await fetch("/api/admin/settings/sunat", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, d: await r.json().catch(() => ({})) };
}

function Item({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-800 p-3">
      <dt className="text-slate-400">{label}</dt>
      <dd className={`mt-0.5 flex items-center gap-1 break-all font-semibold ${ok === undefined ? "text-white" : ok ? "text-emerald-300" : "text-amber-300"}`}>
        {ok !== undefined && (ok ? <CheckCircle2 className="size-3.5 shrink-0" aria-hidden /> : <AlertTriangle className="size-3.5 shrink-0" aria-hidden />)}
        {value}
      </dd>
    </div>
  );
}

/**
 * Superadmin → Settings → «Comprobantes SUNAT»: state and summary of the
 * api-sunat connection and of Whasalia's company there; each one is edited
 * in its own dialog. The receipts are in Superadmin → Facturación Perú.
 */
export function SunatPanel() {
  const { t, locale } = useI18n();
  const [v, setV] = useState<View | null>(null);
  const [company, setCompany] = useState<SunatCompany | null>(null);
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [open, setOpen] = useState<"connection" | "company" | null>(null);
  const [busy, setBusy] = useState<"test" | "toggle" | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const loadCompany = useCallback(() => {
    fetch("/api/admin/settings/sunat/company", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok) {
          setCompany(d);
          setCompanyError(null);
        } else setCompanyError(d.error ?? t("common.error"));
      })
      .catch(() => setCompanyError(t("common.error")));
  }, [t]);

  useEffect(() => {
    fetch("/api/admin/settings/sunat", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setV(d))
      .catch(() => {});
    loadCompany();
  }, [loadCompany]);

  if (!v) return <div className="rounded-xl border border-slate-800 bg-slate-900 p-6"><Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} /></div>;

  const date = (iso: string, time = true) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-PE", time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(iso));
  const connected = !!(v.url && v.email && v.password_set && v.company_id && v.branch_id);
  const cert = company?.certificate;
  const certOk = !!cert?.loaded && !cert.expired;
  const solOk = !!(company?.usuario_sol && company.clave_sol_set);

  const test = async () => {
    setBusy("test");
    setMsg(null);
    const { d } = await send("POST", { action: "test" });
    setBusy(null);
    setMsg(d.ok ? { ok: true, text: t("adminSunat.testOk", { company: d.company ?? "" }) } : { ok: false, text: t("adminSunat.testFail", { error: d.error ?? "" }) });
  };

  const toggle = async () => {
    setBusy("toggle");
    setMsg(null);
    const { ok, d } = await send("PUT", { enabled: !v.enabled });
    setBusy(null);
    if (!ok) return setMsg({ ok: false, text: ERRORS.has(d.error) ? t(`adminSunat.errors.${d.error}`) : t("common.error") });
    setV(d);
    setMsg({ ok: true, text: t("adminSunat.saved") });
  };

  return (
    <>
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

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.connection")}</h3>
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <Item label={t("adminSunat.fields.url")} value={v.url || t("adminSunat.notSet")} ok={!!v.url} />
            <Item label={t("adminSunat.fields.email")} value={v.email || t("adminSunat.notSet")} ok={!!(v.email && v.password_set)} />
            <Item label={t("adminSunat.series")} value={`${v.serie_boleta} · ${v.serie_factura}`} />
          </dl>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.company.title")}</h3>
          {companyError && !company ? (
            <p role="alert" className="text-xs text-amber-300">{companyError}</p>
          ) : !company ? (
            <Loader2 className="size-4 animate-spin text-slate-400" aria-label={t("common.loading")} />
          ) : (
            <dl className="grid gap-3 text-xs sm:grid-cols-4">
              <Item label="RUC" value={company.ruc} />
              <Item
                label={t("adminSunat.company.certificate")}
                value={!cert?.loaded ? t("adminSunat.company.certNone") : cert.expired ? t("adminSunat.company.certExpired") : cert.expires_at ? t("adminSunat.company.certUntil", { date: date(cert.expires_at, false) }) : t("adminSunat.company.certLoaded")}
                ok={certOk && cert?.ruc_matches !== false}
              />
              <Item label={t("adminSunat.company.sol")} value={solOk ? company.usuario_sol! : t("adminSunat.company.solNone")} ok={solOk} />
              <Item label={t("adminSunat.company.mode")} value={t(company.modo_produccion ? "adminSunat.company.production" : "adminSunat.company.beta")} ok={company.modo_produccion} />
            </dl>
          )}
        </div>

        <ul className="flex flex-wrap gap-2 text-xs" aria-label={t("adminSunat.receipts")}>
          {STATUSES.map((s) => (
            <li key={s} className="rounded-lg border border-slate-800 px-2.5 py-1 text-slate-300">
              {t(`adminSunat.status.${s}`)}: <span className="font-bold text-white">{v.counts[s] ?? 0}</span>
            </li>
          ))}
        </ul>

        {v.since && <p className="text-xs text-slate-400">{t("adminSunat.since", { date: date(v.since) })}</p>}
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen("connection")} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
            <Settings2 className="size-4" aria-hidden /> {t("adminSunat.configure")}
          </button>
          <button type="button" onClick={() => setOpen("company")} disabled={!connected} className={btnCls}>
            <Building2 className="size-4" aria-hidden /> {t("adminSunat.company.edit")}
          </button>
          <button type="button" onClick={test} disabled={!!busy || !connected} className={btnCls}>
            {busy === "test" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PlugZap className="size-4" aria-hidden />} {t("adminSunat.test")}
          </button>
          <button type="button" onClick={toggle} disabled={!!busy || (!v.enabled && !connected)} className={btnCls}>
            {busy === "toggle" && <Loader2 className="size-4 animate-spin" aria-hidden />} {v.enabled ? t("adminSunat.disable") : t("adminSunat.enable")}
          </button>
          <Link href="/admin-panel/pe-invoices" className={btnCls}>
            <Receipt className="size-4" aria-hidden /> {t("adminSunat.seeReceipts")}
          </Link>
        </div>
      </section>

      <Dialog open={open === "connection"} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("adminSunat.connectionTitle")}</DialogTitle>
            <DialogDescription>{t("adminSunat.connectionHelp")}</DialogDescription>
          </DialogHeader>
          {open === "connection" && (
            <ConnectionForm
              v={v}
              onSaved={(d) => {
                setV(d);
                setOpen(null);
                setMsg({ ok: true, text: t("adminSunat.saved") });
                loadCompany();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={open === "company"} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("adminSunat.company.title")}</DialogTitle>
            <DialogDescription>{t("adminSunat.company.subtitle")}</DialogDescription>
          </DialogHeader>
          {open === "company" && (
            <SunatCompanyCard
              embedded
              onSaved={(d) => {
                setCompany(d);
                setCompanyError(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The api-sunat connection (URL, Whasalia's user, company, branch, series), inside its dialog. */
function ConnectionForm({ v, onSaved }: { v: View; onSaved: (d: View) => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    url: v.url,
    email: v.email,
    password: "",
    company_id: v.company_id ? String(v.company_id) : "",
    branch_id: v.branch_id ? String(v.branch_id) : "",
    serie_boleta: v.serie_boleta,
    serie_factura: v.serie_factura,
  });
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const save = async () => {
    setBusy("save");
    setMsg(null);
    const { ok, d } = await send("PUT", { ...form, password: form.password || undefined });
    setBusy(null);
    if (!ok) return setMsg({ ok: false, text: ERRORS.has(d.error) ? t(`adminSunat.errors.${d.error}`) : t("common.error") });
    onSaved(d);
  };

  // Tests what is saved: save first if something changed.
  const test = async () => {
    setBusy("test");
    setMsg(null);
    const { d } = await send("POST", { action: "test" });
    setBusy(null);
    setMsg(d.ok ? { ok: true, text: t("adminSunat.testOk", { company: d.company ?? "" }) } : { ok: false, text: t("adminSunat.testFail", { error: d.error ?? "" }) });
  };

  const field = (k: keyof typeof form, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`sunat-${k}`} className={labelCls}>{t(`adminSunat.fields.${k}`)}</label>
      <input id={`sunat-${k}`} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} className={inputCls} {...extra} />
    </div>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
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
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!!busy} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t("adminSunat.save")}
        </button>
        <button type="button" onClick={test} disabled={!!busy || !v.url || !v.email || !v.password_set} className={btnCls}>
          {busy === "test" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PlugZap className="size-4" aria-hidden />} {t("adminSunat.testSaved")}
        </button>
      </div>
    </form>
  );
}
