"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Crown, Loader2, Pencil, Plus, RefreshCw } from "lucide-react";
import { AdminShell } from "../admin-shell";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { BILLABLE_ACTIONS, type BillableAction } from "@/lib/billing/pricing";
import { formatPlanCents } from "@/lib/billing/subscription-pricing";
import type { SpecialPlan } from "@/lib/billing/special-plans";
import type { PlanClient, PlanDue, PlansOverview } from "@/lib/billing/special-plan-admin";

type Data = PlansOverview & { plans: (SpecialPlan & { clients: number })[] };

interface Form {
  id: string | null;
  name: string;
  price: string;
  credits: string;
  step_price: string;
  step_tokens: string;
  payment: "card" | "manual";
  is_active: boolean;
  notes: string;
  costs: Partial<Record<BillableAction, string>>;
}

const EMPTY: Form = { id: null, name: "", price: "", credits: "", step_price: "", step_tokens: "1000", payment: "card", is_active: true, notes: "", costs: {} };

const card = "rounded-xl border border-slate-800 bg-slate-900 p-4";
const inputCls =
  "w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50";
const labelCls = "mb-1 block text-xs font-medium text-slate-400";
const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50";
const primary = cn(btn, "bg-emerald-600 text-white hover:bg-emerald-500");
const ghost = cn(btn, "border border-slate-700 text-slate-200 hover:bg-slate-800");

/** Special plans: made here, never listed; the client subscribes with the hidden link or gets the plan assigned. */
export default function AdminPlansPage() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [assign, setAssign] = useState<{ workspace_id: string; plan_id: string; when: "now" | "renewal" }>({ workspace_id: "", plan_id: "", when: "renewal" });
  const lc = locale === "en" ? "en-US" : "es-PE";
  const nf = new Intl.NumberFormat(lc);
  const day = (iso: string) => new Intl.DateTimeFormat(lc, { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(iso));
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/special-plans", { cache: "no-store" }).catch(() => null);
    if (r?.ok) {
      setData(await r.json());
      setFailed(false);
    } else setFailed(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    void load();
  }, [load]);

  const planName = useCallback((id: string | null) => (id ? (data?.plans.find((p) => p.id === id)?.name ?? "—") : t("specialPlans.standard")), [data, t]);
  const bizName = useMemo(() => new Map((data?.businesses ?? []).map((b) => [b.workspace_id, b])), [data]);
  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!data || term.length < 2) return [];
    return data.businesses.filter((b) => b.name.toLowerCase().includes(term) || (b.owner_email ?? "").toLowerCase().includes(term)).slice(0, 8);
  }, [data, q]);

  const edit = (p: SpecialPlan) =>
    setForm({
      id: p.id,
      name: p.name,
      price: String(p.price_cents / 100),
      credits: String(p.credits),
      step_price: String(p.step_price_cents / 100),
      step_tokens: String(p.step_tokens),
      payment: p.payment,
      is_active: p.is_active,
      notes: p.notes ?? "",
      costs: Object.fromEntries(Object.entries(p.action_costs).map(([k, v]) => [k, String(v)])),
    });

  const save = async () => {
    if (!form) return;
    setBusy("form");
    setMsg(null);
    const body = {
      name: form.name,
      price: Number(form.price),
      credits: Number(form.credits),
      step_price: Number(form.step_price || 0),
      step_tokens: Number(form.step_tokens || 1000),
      payment: form.payment,
      is_active: form.is_active,
      notes: form.notes,
      action_costs: Object.fromEntries(Object.entries(form.costs).filter(([, v]) => v !== "" && v !== undefined).map(([k, v]) => [k, Number(v)])),
    };
    const r = await fetch(form.id ? `/api/admin/special-plans/${form.id}` : "/api/admin/special-plans", {
      method: form.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(null);
    if (!r?.ok) {
      const err = ((await r?.json().catch(() => ({}))) as { error?: string })?.error;
      setMsg({ ok: false, text: t(`specialPlans.errors.${err ?? "generic"}`) });
      return;
    }
    setForm(null);
    setMsg({ ok: true, text: t("specialPlans.saved") });
    void load();
  };

  const regenerate = async (p: SpecialPlan) => {
    if (!window.confirm(t("specialPlans.regenerateConfirm"))) return;
    setBusy(`link:${p.id}`);
    await fetch(`/api/admin/special-plans/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "regenerate_link" }) }).catch(() => null);
    setBusy(null);
    void load();
  };

  const copy = async (p: SpecialPlan) => {
    await navigator.clipboard.writeText(`${origin}/settings/plan/${p.link_token}`).catch(() => {});
    setCopied(p.id);
    setTimeout(() => setCopied(null), 2000);
  };

  const doAssign = async () => {
    const biz = bizName.get(assign.workspace_id);
    if (!biz) return;
    const target = planName(assign.plan_id || null);
    if (!window.confirm(t(assign.when === "now" ? "specialPlans.assign.confirmNow" : "specialPlans.assign.confirmRenewal", { name: biz.name, plan: target }))) return;
    setBusy("assign");
    setMsg(null);
    const r = await fetch("/api/admin/special-plans/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspace_id: assign.workspace_id, plan_id: assign.plan_id || null, when: assign.when }),
    }).catch(() => null);
    setBusy(null);
    const out = (await r?.json().catch(() => ({}))) as { outcome?: string; error?: string; detail?: string | null };
    if (!r?.ok) setMsg({ ok: false, text: t(`specialPlans.errors.${out?.error ?? "generic"}`) });
    else setMsg({ ok: out.outcome !== "charge_failed", text: `${t(`specialPlans.assign.outcome.${out.outcome ?? "assigned"}`)}${out.detail ? ` (${out.detail})` : ""}` });
    setQ("");
    setAssign((a) => ({ ...a, workspace_id: "" }));
    void load();
  };

  const pay = async (d: PlanDue) => {
    const biz = bizName.get(d.workspace_id)?.name ?? d.workspace_id;
    if (!window.confirm(t("specialPlans.dues.confirm", { amount: formatPlanCents(d.plan_cents + d.overage_cents), name: biz }))) return;
    setBusy(`due:${d.id}`);
    const r = await fetch(`/api/admin/special-plans/dues/${d.id}`, { method: "POST" }).catch(() => null);
    setBusy(null);
    setMsg(r?.ok ? { ok: true, text: t("specialPlans.dues.paid") } : { ok: false, text: t("specialPlans.errors.generic") });
    void load();
  };

  const end = async (c: PlanClient) => {
    if (!window.confirm(t("specialPlans.clients.endConfirm", { name: c.name }))) return;
    setBusy(`end:${c.workspace_id}`);
    const r = await fetch("/api/admin/special-plans/end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspace_id: c.workspace_id }) }).catch(() => null);
    setBusy(null);
    setMsg(r?.ok ? { ok: true, text: t("specialPlans.clients.ended") } : { ok: false, text: t("specialPlans.errors.generic") });
    void load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Crown className="size-6 text-emerald-400" aria-hidden /> {t("specialPlans.title")}
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-400">{t("specialPlans.subtitle")}</p>
          </div>
          <button type="button" className={primary} onClick={() => setForm(EMPTY)}>
            <Plus className="size-4" aria-hidden /> {t("specialPlans.new")}
          </button>
        </div>

        {msg && <p role="status" className={cn("rounded-lg border px-3 py-2 text-sm", msg.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300")}>{msg.text}</p>}
        {failed && <p className="text-sm text-red-400">{t("specialPlans.errors.generic")}</p>}
        {!data && !failed && <Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} />}

        {data && (
          <>
            {/* Businesses per plan */}
            <section className={card} aria-labelledby="plans-counts">
              <h2 id="plans-counts" className="mb-3 text-sm font-semibold text-white">{t("specialPlans.counts.title")}</h2>
              <ul className="flex flex-wrap gap-2 text-sm">
                <li className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-300">{t("specialPlans.counts.free")}: <strong className="text-white">{nf.format(data.counts.free)}</strong></li>
                <li className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-300">{t("specialPlans.standard")}: <strong className="text-white">{nf.format(data.counts.standard)}</strong></li>
                {data.plans.map((p) => (
                  <li key={p.id} className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-emerald-200">{p.name}: <strong className="text-white">{nf.format(data.counts.special[p.id] ?? 0)}</strong></li>
                ))}
              </ul>
            </section>

            {/* Create / edit */}
            {form && (
              <section className={card} aria-labelledby="plan-form">
                <h2 id="plan-form" className="mb-3 text-sm font-semibold text-white">{form.id ? t("specialPlans.edit") : t("specialPlans.new")}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="sp-name" className={labelCls}>{t("specialPlans.fields.name")}</label>
                    <input id="sp-name" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Viral 200k" />
                  </div>
                  <div>
                    <label htmlFor="sp-price" className={labelCls}>{t("specialPlans.fields.price")}</label>
                    <input id="sp-price" type="number" min="0.5" step="0.01" className={inputCls} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="450" />
                  </div>
                  <div>
                    <label htmlFor="sp-credits" className={labelCls}>{t("specialPlans.fields.credits")}</label>
                    <input id="sp-credits" type="number" min="1" step="1" className={inputCls} value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} placeholder="200000" />
                  </div>
                  <div>
                    <label htmlFor="sp-step-price" className={labelCls}>{t("specialPlans.fields.stepPrice")}</label>
                    <input id="sp-step-price" type="number" min="0" step="0.01" className={inputCls} value={form.step_price} onChange={(e) => setForm({ ...form, step_price: e.target.value })} placeholder="2.50" />
                  </div>
                  <div>
                    <label htmlFor="sp-step-tokens" className={labelCls}>{t("specialPlans.fields.stepTokens")}</label>
                    <input id="sp-step-tokens" type="number" min="1" step="1" className={inputCls} value={form.step_tokens} onChange={(e) => setForm({ ...form, step_tokens: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="sp-payment" className={labelCls}>{t("specialPlans.fields.payment")}</label>
                    <select id="sp-payment" className={inputCls} value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value === "manual" ? "manual" : "card" })}>
                      <option value="card">{t("specialPlans.payment.card")}</option>
                      <option value="manual">{t("specialPlans.payment.manual")}</option>
                    </select>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-500">{t("specialPlans.fields.unlimitedHint")}</p>
                <div className="mt-4">
                  <p className={labelCls}>{t("specialPlans.fields.costs")}</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {BILLABLE_ACTIONS.map((a) => (
                      <div key={a} className="flex items-center gap-2">
                        <input
                          id={`sp-cost-${a}`}
                          type="number"
                          min="0"
                          step="0.1"
                          className={inputCls + " w-20"}
                          value={form.costs[a] ?? ""}
                          placeholder="—"
                          onChange={(e) => setForm({ ...form, costs: { ...form.costs, [a]: e.target.value } })}
                        />
                        <label htmlFor={`sp-cost-${a}`} className="text-xs text-slate-300">{t(`billing.costs.${a}`)}</label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sp-notes" className={labelCls}>{t("specialPlans.fields.notes")}</label>
                    <textarea id="sp-notes" rows={2} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 self-end text-sm text-slate-300">
                    <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> {t("specialPlans.fields.active")}
                  </label>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" className={primary} disabled={busy === "form"} onClick={() => void save()}>
                    {busy === "form" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} {t("specialPlans.save")}
                  </button>
                  <button type="button" className={ghost} onClick={() => setForm(null)}>{t("common.cancel")}</button>
                </div>
              </section>
            )}

            {/* The plans */}
            <section aria-labelledby="plans-list" className="space-y-3">
              <h2 id="plans-list" className="text-sm font-semibold text-white">{t("specialPlans.list")}</h2>
              {data.plans.length === 0 && <p className="text-sm text-slate-400">{t("specialPlans.none")}</p>}
              <div className="grid gap-3 lg:grid-cols-2">
                {data.plans.map((p) => (
                  <article key={p.id} className={cn(card, !p.is_active && "opacity-60")}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-white">{p.name}</h3>
                        <p className="text-sm text-slate-300">
                          {t("specialPlans.summary", { price: formatPlanCents(p.price_cents), n: nf.format(p.credits) })}
                        </p>
                        <p className="text-xs text-slate-400">
                          {t("specialPlans.extra", { price: formatPlanCents(p.step_price_cents), n: nf.format(p.step_tokens) })} · {t(`specialPlans.payment.${p.payment}`)} · {t("specialPlans.clientsN", { n: p.clients })}
                          {!p.is_active && ` · ${t("specialPlans.inactive")}`}
                        </p>
                        {Object.keys(p.action_costs).length > 0 && (
                          <p className="mt-1 text-xs text-slate-400">
                            {Object.entries(p.action_costs).map(([a, c]) => `${t(`billing.costs.${a}`)}: ${c}`).join(" · ")}
                          </p>
                        )}
                        {p.notes && <p className="mt-1 text-xs italic text-slate-500">{p.notes}</p>}
                      </div>
                      <button type="button" className={ghost} onClick={() => edit(p)}>
                        <Pencil className="size-4" aria-hidden /> {t("specialPlans.editShort")}
                      </button>
                    </div>
                    {p.payment === "card" ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <input readOnly aria-label={t("specialPlans.link")} className={inputCls + " min-w-0 flex-1 text-xs"} value={`${origin}/settings/plan/${p.link_token}`} />
                        <button type="button" className={ghost} onClick={() => void copy(p)}>
                          {copied === p.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied === p.id ? t("specialPlans.copied") : t("specialPlans.copy")}
                        </button>
                        <button type="button" className={ghost} disabled={busy === `link:${p.id}`} onClick={() => void regenerate(p)}>
                          <RefreshCw className="size-4" aria-hidden /> {t("specialPlans.regenerate")}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">{t("specialPlans.manualHint")}</p>
                    )}
                  </article>
                ))}
              </div>
            </section>

            {/* Assign */}
            <section className={card} aria-labelledby="plans-assign">
              <h2 id="plans-assign" className="mb-1 text-sm font-semibold text-white">{t("specialPlans.assign.title")}</h2>
              <p className="mb-3 text-xs text-slate-400">{t("specialPlans.assign.hint")}</p>
              <div className="grid gap-3 lg:grid-cols-4">
                <div className="relative lg:col-span-2">
                  <label htmlFor="sp-biz" className={labelCls}>{t("specialPlans.assign.business")}</label>
                  <input
                    id="sp-biz"
                    className={inputCls}
                    value={assign.workspace_id ? (bizName.get(assign.workspace_id)?.name ?? "") : q}
                    onChange={(e) => {
                      setAssign((a) => ({ ...a, workspace_id: "" }));
                      setQ(e.target.value);
                    }}
                    placeholder={t("specialPlans.assign.search")}
                    autoComplete="off"
                  />
                  {!assign.workspace_id && matches.length > 0 && (
                    <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-800 text-sm shadow-lg">
                      {matches.map((b) => (
                        <li key={b.workspace_id}>
                          <button type="button" className="w-full px-3 py-2 text-left text-slate-200 hover:bg-slate-700" onClick={() => setAssign((a) => ({ ...a, workspace_id: b.workspace_id }))}>
                            {b.name} <span className="text-xs text-slate-400">{b.owner_email ?? ""}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <label htmlFor="sp-plan" className={labelCls}>{t("specialPlans.assign.plan")}</label>
                  <select id="sp-plan" className={inputCls} value={assign.plan_id} onChange={(e) => setAssign((a) => ({ ...a, plan_id: e.target.value }))}>
                    <option value="">{t("specialPlans.standard")}</option>
                    {data.plans.filter((p) => p.is_active).map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <fieldset>
                  <legend className={labelCls}>{t("specialPlans.assign.when")}</legend>
                  <div className="flex flex-col gap-1 text-sm text-slate-300">
                    {(["renewal", "now"] as const).map((w) => (
                      <label key={w} className="flex items-center gap-2">
                        <input type="radio" name="sp-when" checked={assign.when === w} onChange={() => setAssign((a) => ({ ...a, when: w }))} /> {t(`specialPlans.assign.${w}`)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <p className="mt-2 text-xs text-slate-500">{t(assign.when === "now" ? "specialPlans.assign.nowHint" : "specialPlans.assign.renewalHint")}</p>
              <button type="button" className={cn(primary, "mt-3")} disabled={!assign.workspace_id || busy === "assign"} onClick={() => void doAssign()}>
                {busy === "assign" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} {t("specialPlans.assign.submit")}
              </button>
            </section>

            {/* Clients of special plans */}
            <section className={card} aria-labelledby="plans-clients">
              <h2 id="plans-clients" className="mb-3 text-sm font-semibold text-white">{t("specialPlans.clients.title")}</h2>
              {data.clients.length === 0 ? (
                <p className="text-sm text-slate-400">{t("specialPlans.clients.none")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-slate-400">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.business")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.now")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.next")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.payment")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.renews")}</th>
                        <th className="py-2 font-medium"><span className="sr-only">{t("specialPlans.clients.actions")}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {data.clients.map((c) => (
                        <tr key={c.workspace_id}>
                          <td className="py-2 pr-3">
                            <p className="font-medium text-white">{c.name}</p>
                            <p className="text-xs text-slate-400">{c.owner_email ?? "—"}</p>
                          </td>
                          <td className="py-2 pr-3">{c.provider ? planName(c.billed_plan_id) : t("specialPlans.counts.free")}</td>
                          <td className="py-2 pr-3">{planName(c.assigned_plan_id)}</td>
                          <td className="py-2 pr-3">
                            {c.provider ? t(`specialPlans.payment.${c.provider === "manual" ? "manual" : "card"}`) : t("specialPlans.clients.waiting")}
                            {c.status === "past_due" && <span className="block text-xs text-red-300">{c.last_error ?? t("specialPlans.clients.pastDue")}</span>}
                          </td>
                          <td className="py-2 pr-3">{c.period_end ? day(c.period_end) : "—"}</td>
                          <td className="py-2 text-right">
                            {c.provider === "manual" && (
                              <button type="button" className={ghost} disabled={busy === `end:${c.workspace_id}`} onClick={() => void end(c)}>{t("specialPlans.clients.end")}</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Transfers */}
            <section className={card} aria-labelledby="plans-dues">
              <h2 id="plans-dues" className="mb-1 text-sm font-semibold text-white">{t("specialPlans.dues.title")}</h2>
              <p className="mb-3 text-xs text-slate-400">{t("specialPlans.dues.hint")}</p>
              {data.dues.length === 0 ? (
                <p className="text-sm text-slate-400">{t("specialPlans.dues.none")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-slate-400">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.clients.business")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.dues.period")}</th>
                        <th className="py-2 pr-3 font-medium">{t("specialPlans.dues.amount")}</th>
                        <th className="py-2 font-medium">{t("specialPlans.dues.status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {data.dues.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2 pr-3">
                            <p className="font-medium text-white">{bizName.get(d.workspace_id)?.name ?? d.workspace_id}</p>
                            <p className="text-xs text-slate-400">{d.plan_name}</p>
                          </td>
                          <td className="py-2 pr-3">{d.plan_cents ? `${day(d.period_start)} – ${day(d.period_end)}` : t("specialPlans.dues.final")}</td>
                          <td className="py-2 pr-3">
                            <p className="font-medium text-white">{formatPlanCents(d.plan_cents + d.overage_cents)}</p>
                            {d.overage_credits > 0 && <p className="text-xs text-slate-400">{t("specialPlans.dues.extra", { n: nf.format(d.overage_credits), price: formatPlanCents(d.overage_cents) })}</p>}
                          </td>
                          <td className="py-2">
                            {d.paid_at ? (
                              <span className="text-emerald-300">{t("specialPlans.dues.paidOn", { date: day(d.paid_at) })}</span>
                            ) : (
                              <button type="button" className={primary} disabled={busy === `due:${d.id}`} onClick={() => void pay(d)}>
                                {busy === `due:${d.id}` ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} {t("specialPlans.dues.record")}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
