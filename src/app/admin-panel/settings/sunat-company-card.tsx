"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Building2, CheckCircle2, Loader2, Save } from "lucide-react";
import { useI18n } from "@/i18n/client";

const inputCls = "w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50";
const labelCls = "block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5";
const TEXT = ["razon_social", "nombre_comercial", "direccion", "ubigeo", "distrito", "provincia", "departamento"] as const;
const PRINT = ["telefono", "email", "web"] as const;

export interface SunatCompany {
  ruc: string;
  razon_social: string | null;
  nombre_comercial: string | null;
  direccion: string | null;
  ubigeo: string | null;
  distrito: string | null;
  provincia: string | null;
  departamento: string | null;
  telefono: string | null;
  email: string | null;
  web: string | null;
  logo_set: boolean;
  modo_produccion: boolean;
  usuario_sol: string | null;
  clave_sol_set: boolean;
  certificate: { loaded: boolean; subject: string | null; expires_at: string | null; expired: boolean; ruc_matches: boolean | null };
}

type Errors = Record<string, string[]>;

/**
 * Platform admin: Whasalia's company in api-sunat — digital certificate,
 * secondary SOL user, fiscal address and beta / production. Sent straight to
 * api-sunat; Whasalia keeps none of it.
 */
export function SunatCompanyCard({ embedded = false, onSaved }: { embedded?: boolean; onSaved?: (d: SunatCompany) => void } = {}) {
  const { t, locale } = useI18n();
  const [c, setC] = useState<SunatCompany | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState<Record<(typeof TEXT)[number], string>>({ razon_social: "", nombre_comercial: "", direccion: "", ubigeo: "", distrito: "", provincia: "", departamento: "" });
  const [print, setPrint] = useState<Record<(typeof PRINT)[number], string>>({ telefono: "", email: "", web: "" });
  const logoRef = useRef<HTMLInputElement>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [sol, setSol] = useState({ usuario_sol: "", clave_sol: "", certificado_password: "" });
  const [mode, setMode] = useState<"0" | "1">("0");
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const apply = useCallback((d: SunatCompany) => {
    setC(d);
    setText({ razon_social: d.razon_social ?? "", nombre_comercial: d.nombre_comercial ?? "", direccion: d.direccion ?? "", ubigeo: d.ubigeo ?? "", distrito: d.distrito ?? "", provincia: d.provincia ?? "", departamento: d.departamento ?? "" });
    setPrint({ telefono: d.telefono ?? "", email: d.email ?? "", web: d.web ?? "" });
    setRemoveLogo(false);
    if (logoRef.current) logoRef.current.value = "";
    setSol({ usuario_sol: d.usuario_sol ?? "", clave_sol: "", certificado_password: "" });
    setMode(d.modo_produccion ? "1" : "0");
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  useEffect(() => {
    fetch("/api/admin/settings/sunat/company", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok) apply(d);
        else setLoadError(d.error ?? t("common.error"));
      })
      .catch(() => setLoadError(t("common.error")));
  }, [apply, t]);

  const save = async () => {
    setBusy(true);
    setErrors({});
    setMsg(null);
    const form = new FormData();
    for (const k of TEXT) form.set(k, text[k]);
    for (const [k, v] of Object.entries(sol)) if (v) form.set(k, v);
    form.set("modo_produccion", mode);
    const file = fileRef.current?.files?.[0];
    if (file) form.set("certificado", file, file.name);
    for (const k of PRINT) form.set(k, print[k]);
    const logo = logoRef.current?.files?.[0];
    if (logo) form.set("logo", logo, logo.name);
    else if (removeLogo) form.set("logo_remove", "1");
    const r = await fetch("/api/admin/settings/sunat/company", { method: "POST", body: form });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setErrors(d.errors ?? {});
      return setMsg({ ok: false, text: d.error ?? t("common.error") });
    }
    apply(d);
    setLoadError(null);
    setMsg({ ok: true, text: t("adminSunat.company.saved") });
    onSaved?.(d);
  };

  const date = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-PE", { dateStyle: "medium" }).format(new Date(iso));
  const err = (k: string) => errors[k]?.length ? <p id={`sc-${k}-err`} className="mt-1 text-xs text-red-300">{errors[k].join(" ")}</p> : null;
  const aria = (k: string) => (errors[k]?.length ? { "aria-invalid": true, "aria-describedby": `sc-${k}-err` } : {});

  if (!c && !loadError) return <div className={embedded ? "py-4" : "rounded-xl border border-slate-800 bg-slate-900 p-6"}><Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} /></div>;

  const cert = c?.certificate;
  return (
    <section className={embedded ? "space-y-5" : "space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-6"} aria-labelledby={embedded ? undefined : "sunat-company-title"} aria-label={embedded ? t("adminSunat.company.title") : undefined}>
      {!embedded && (
        <div>
          <h2 id="sunat-company-title" className="flex items-center gap-2 text-sm font-bold text-white">
            <Building2 className="size-4 text-emerald-400" aria-hidden /> {t("adminSunat.company.title")}
          </h2>
          <p className="mt-1 max-w-xl text-xs text-slate-400">{t("adminSunat.company.subtitle")}</p>
        </div>
      )}

      {loadError && !c ? (
        <p role="alert" className="text-xs text-amber-300">{loadError}</p>
      ) : c && (
        <>
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 p-3">
              <dt className="text-slate-400">RUC</dt>
              <dd className="mt-0.5 font-semibold text-white">{c.ruc}</dd>
            </div>
            <div className="rounded-lg border border-slate-800 p-3">
              <dt className="text-slate-400">{t("adminSunat.company.certificate")}</dt>
              <dd className={`mt-0.5 flex items-center gap-1 font-semibold ${cert?.loaded && !cert.expired ? "text-emerald-300" : "text-amber-300"}`}>
                {cert?.loaded && !cert.expired ? <CheckCircle2 className="size-3.5" aria-hidden /> : <AlertTriangle className="size-3.5" aria-hidden />}
                {!cert?.loaded ? t("adminSunat.company.certNone") : cert.expired ? t("adminSunat.company.certExpired") : cert.expires_at ? t("adminSunat.company.certUntil", { date: date(cert.expires_at) }) : t("adminSunat.company.certLoaded")}
              </dd>
              {cert?.loaded && cert.ruc_matches === false && <dd className="mt-1 text-amber-300">{t("adminSunat.company.certOtherRuc")}</dd>}
            </div>
            <div className="rounded-lg border border-slate-800 p-3">
              <dt className="text-slate-400">{t("adminSunat.company.sol")}</dt>
              <dd className={`mt-0.5 font-semibold ${c.usuario_sol && c.clave_sol_set ? "text-emerald-300" : "text-amber-300"}`}>
                {c.usuario_sol && c.clave_sol_set ? c.usuario_sol : t("adminSunat.company.solNone")}
              </dd>
            </div>
          </dl>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.company.credentials")}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="sc-cert" className={labelCls}>{t("adminSunat.company.fields.certificado")}</label>
                <input ref={fileRef} id="sc-cert" type="file" accept=".pfx,.p12,.pem" className={`${inputCls} file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white`} {...aria("certificado")} />
                {err("certificado")}
              </div>
              <div>
                <label htmlFor="sc-certpass" className={labelCls}>{t("adminSunat.company.fields.certificado_password")}</label>
                <input id="sc-certpass" type="password" autoComplete="new-password" value={sol.certificado_password} onChange={(e) => setSol((s) => ({ ...s, certificado_password: e.target.value }))} className={inputCls} {...aria("certificado_password")} />
                {err("certificado_password")}
              </div>
              <div />
              <div>
                <label htmlFor="sc-user" className={labelCls}>{t("adminSunat.company.fields.usuario_sol")}</label>
                <input id="sc-user" autoComplete="off" value={sol.usuario_sol} onChange={(e) => setSol((s) => ({ ...s, usuario_sol: e.target.value.toUpperCase() }))} placeholder="FACTURA1" className={inputCls} {...aria("usuario_sol")} />
                {err("usuario_sol")}
              </div>
              <div>
                <label htmlFor="sc-pass" className={labelCls}>{t("adminSunat.company.fields.clave_sol")}</label>
                <input id="sc-pass" type="password" autoComplete="new-password" value={sol.clave_sol} onChange={(e) => setSol((s) => ({ ...s, clave_sol: e.target.value }))} placeholder={c.clave_sol_set ? t("adminSunat.passwordSet") : ""} className={inputCls} {...aria("clave_sol")} />
                {err("clave_sol")}
              </div>
            </div>
            <p className="text-xs text-slate-400">{t("adminSunat.company.credentialsHelp")}</p>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.company.address")}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {TEXT.map((k) => (
                <div key={k} className={k === "razon_social" || k === "direccion" ? "sm:col-span-2" : ""}>
                  <label htmlFor={`sc-${k}`} className={labelCls}>{t(`adminSunat.company.fields.${k}`)}</label>
                  <input id={`sc-${k}`} value={text[k]} inputMode={k === "ubigeo" ? "numeric" : undefined} maxLength={k === "ubigeo" ? 6 : 250} onChange={(e) => setText((x) => ({ ...x, [k]: e.target.value }))} className={inputCls} {...aria(k)} />
                  {err(k)}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.company.print")}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="sc-logo" className={labelCls}>{t("adminSunat.company.fields.logo")}</label>
                <input ref={logoRef} id="sc-logo" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" className={`${inputCls} file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white`} aria-describedby={errors.logo?.length ? "sc-logo-err sc-logo-state" : "sc-logo-state"} aria-invalid={errors.logo?.length ? true : undefined} />
                <p id="sc-logo-state" className={`mt-1 text-xs ${c.logo_set ? "text-emerald-300" : "text-amber-300"}`}>{t(c.logo_set ? "adminSunat.company.logoSet" : "adminSunat.company.logoNone")}</p>
                {c.logo_set && (
                  <label className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                    <input type="checkbox" checked={removeLogo} onChange={(e) => setRemoveLogo(e.target.checked)} className="accent-emerald-500" />
                    {t("adminSunat.company.logoRemove")}
                  </label>
                )}
                {err("logo")}
              </div>
              {PRINT.map((k) => (
                <div key={k} className={k === "web" ? "sm:col-span-2" : ""}>
                  <label htmlFor={`sc-${k}`} className={labelCls}>{t(`adminSunat.company.fields.${k}`)}</label>
                  <input id={`sc-${k}`} type={k === "email" ? "email" : k === "telefono" ? "tel" : "text"} inputMode={k === "web" ? "url" : undefined} value={print[k]} maxLength={k === "telefono" ? 30 : 200} placeholder={k === "web" ? "whasalia.com" : undefined} onChange={(e) => setPrint((x) => ({ ...x, [k]: e.target.value }))} className={inputCls} {...aria(k)} />
                  {err(k)}
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">{t("adminSunat.company.printHelp")}</p>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("adminSunat.company.mode")}</legend>
            <div className="flex flex-wrap gap-2">
              {(["0", "1"] as const).map((m) => (
                <label key={m} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${mode === m ? "border-emerald-500 bg-emerald-500/10 text-white" : "border-slate-700 text-slate-300"}`}>
                  <input type="radio" name="sc-mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-emerald-500" />
                  {t(m === "1" ? "adminSunat.company.production" : "adminSunat.company.beta")}
                </label>
              ))}
            </div>
            <p className="text-xs text-slate-400">{t("adminSunat.company.modeHelp")}</p>
            {err("modo_produccion")}
          </fieldset>
        </>
      )}

      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}
      {c && (
        <button type="button" onClick={save} disabled={busy} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t("adminSunat.company.save")}
        </button>
      )}
    </section>
  );
}
