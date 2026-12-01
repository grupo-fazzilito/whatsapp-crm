"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, Download, Loader2, RefreshCw, Search } from "lucide-react";
import { AdminShell } from "../admin-shell";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { dueWithin, limaDay, limaMonth, nextMonth, type PlanState } from "@/lib/billing/subscription-status";

interface Row {
  workspace_id: string;
  name: string;
  owner_email: string | null;
  joined_at: string;
  state: PlanState;
  status: string | null;
  started_at: string | null;
  period_end: string | null;
  price_cents: number;
  overage_cents: number;
  next_charge_cents: number;
  currency: string;
  card_label: string | null;
  last_error: string | null;
  cancel_requested_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
}

type Range = "today" | "tomorrow" | "week" | "month" | "next_month";
const RANGES: Range[] = ["today", "tomorrow", "week", "month", "next_month"];
const STATES: PlanState[] = ["subscribed", "canceling", "past_due", "free"];

const STATE_CLS: Record<PlanState, string> = {
  subscribed: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  canceling: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  past_due: "border-red-500/40 bg-red-500/10 text-red-300",
  free: "border-slate-600 bg-slate-800 text-slate-400",
};

const card = "rounded-xl border border-slate-800 bg-slate-900 p-4";
const control =
  "rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/50";

/** Renewals still to be charged (live plans with a date). */
const renewing = (r: Row) => r.state !== "free" && !!r.period_end;

export default function AdminSubscriptionsPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const [stateF, setStateF] = useState<PlanState | "all">("all");
  const [rangeF, setRangeF] = useState<Range | "all">("all");
  const [dayF, setDayF] = useState<string | null>(null);
  const [calMonth, setCalMonth] = useState(() => limaMonth(new Date()));
  const [cancelMonth, setCancelMonth] = useState(() => limaMonth(new Date()));

  const loc = locale === "en" ? "en-US" : "es-PE";
  const money = (cents: number) => `S/ ${new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)}`;
  const date = (iso: string | null) => (iso ? new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(iso)) : "—");
  const monthName = (m: string) => new Intl.DateTimeFormat(loc, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

  const load = useCallback(async () => {
    setError(false);
    const res = await fetch("/api/admin/subscriptions", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError(true);
    const body = (await res.json()) as { rows: Row[]; now: string };
    setRows(body.rows);
    setNow(new Date(body.now));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const all = useMemo(() => rows ?? [], [rows]);
  const live = all.filter(renewing);

  const kpi = {
    active: all.filter((r) => r.state === "subscribed" || r.state === "canceling").length,
    canceling: all.filter((r) => r.state === "canceling").length,
    free: all.filter((r) => r.state === "free").length,
    mrr: all.filter((r) => r.state === "subscribed").reduce((s, r) => s + r.price_cents, 0),
    pastDue: all.filter((r) => r.state === "past_due"),
  };
  const income = RANGES.map((range) => {
    const list = live.filter((r) => r.state !== "past_due" && dueWithin(r.period_end!, range, now));
    return { range, n: list.length, cents: list.reduce((s, r) => s + r.next_charge_cents, 0) };
  });

  // Calendar: renewals per Lima day of the chosen month.
  const byDay = new Map<string, { n: number; cents: number }>();
  for (const r of live) {
    const d = limaDay(r.period_end!);
    if (d.slice(0, 7) !== calMonth) continue;
    const v = byDay.get(d) ?? { n: 0, cents: 0 };
    byDay.set(d, { n: v.n + 1, cents: v.cents + r.next_charge_cents });
  }
  const [cy, cm] = calMonth.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(cy, cm, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(cy, cm - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const today = limaDay(now);

  // Cancellations of the chosen month.
  const requested = all.filter((r) => r.cancel_requested_at && limaMonth(r.cancel_requested_at) === cancelMonth);
  const ended = all.filter((r) => r.ended_at && limaMonth(r.ended_at) === cancelMonth);
  const lost = [...new Map([...requested, ...ended].map((r) => [r.workspace_id, r])).values()].reduce((s, r) => s + r.price_cents, 0);
  const months = (r: Row) => {
    if (!r.started_at) return 0;
    const end = new Date(r.ended_at ?? r.period_end ?? now);
    return Math.max(1, Math.round((end.getTime() - new Date(r.started_at).getTime()) / (30.44 * 86_400_000)));
  };
  const monthOptions = useMemo(() => {
    const out: string[] = [];
    let m = limaMonth(now);
    const [y, mo] = m.split("-").map(Number);
    for (let i = 0; i < 12; i++) {
      const d = new Date(Date.UTC(y, mo - 1 - i, 15));
      m = d.toISOString().slice(0, 7);
      out.push(m);
    }
    return out;
  }, [now]);

  const filtered = all
    .filter((r) => {
      const s = q.trim().toLowerCase();
      if (s && !r.name.toLowerCase().includes(s) && !(r.owner_email ?? "").toLowerCase().includes(s)) return false;
      if (stateF !== "all" && r.state !== stateF) return false;
      if (dayF) return renewing(r) && limaDay(r.period_end!) === dayF;
      if (rangeF !== "all") return renewing(r) && dueWithin(r.period_end!, rangeF, now);
      return true;
    })
    .sort((a, b) => {
      // Live plans first, by next renewal; then free ones, newest first.
      if (renewing(a) !== renewing(b)) return renewing(a) ? -1 : 1;
      if (renewing(a)) return a.period_end!.localeCompare(b.period_end!);
      return b.joined_at.localeCompare(a.joined_at);
    });

  const downloadCsv = () => {
    const head = ["business", "email", "status", "subscribed_since", "next_renewal", "estimated_amount_pen", "card", "cancel_requested_at", "ended_at", "end_reason", "last_error"];
    const cell = (v: string | number | null) => {
      const s = v === null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = filtered.map((r) =>
      [r.name, r.owner_email, r.state, r.started_at && r.state !== "free" ? limaDay(r.started_at) : null, r.period_end && r.state !== "free" ? limaDay(r.period_end) : null, (r.next_charge_cents / 100).toFixed(2), r.card_label, r.cancel_requested_at ? limaDay(r.cancel_requested_at) : null, r.ended_at ? limaDay(r.ended_at) : null, r.end_reason, r.last_error].map(cell).join(","),
    );
    const blob = new Blob(["﻿" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `suscripciones-${today}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <CreditCard className="size-6 text-emerald-400" aria-hidden /> {t("adminSubs.title")}
            </h1>
            <p className="mt-1 text-sm text-slate-400">{t("adminSubs.subtitle")}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={downloadCsv} disabled={!rows} className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50">
              <Download className="size-3.5" aria-hidden /> {t("adminSubs.csv")}
            </button>
            <button onClick={() => void load()} className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white">
              <RefreshCw className="size-3.5" aria-hidden /> {t("adminSubs.refresh")}
            </button>
          </div>
        </div>

        {error && <p role="alert" className="text-sm text-red-400">{t("adminSubs.error")}</p>}
        {!rows && !error && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="size-8 animate-spin text-emerald-400" aria-label={t("adminSubs.loading")} />
          </div>
        )}

        {rows && (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className={card}>
                <p className="text-xs text-slate-400">{t("adminSubs.kpi.active")}</p>
                <p className="mt-1 text-2xl font-bold text-white tabular-nums">{kpi.active}</p>
                {kpi.canceling > 0 && <p className="mt-1 text-xs text-amber-300">{t("adminSubs.kpi.activeHint", { n: kpi.canceling })}</p>}
              </div>
              <div className={card}>
                <p className="text-xs text-slate-400">{t("adminSubs.kpi.free")}</p>
                <p className="mt-1 text-2xl font-bold text-white tabular-nums">{kpi.free}</p>
              </div>
              <div className={card}>
                <p className="text-xs text-slate-400">{t("adminSubs.kpi.mrr")}</p>
                <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">{money(kpi.mrr)}</p>
                <p className="mt-1 text-xs text-slate-500">{t("adminSubs.kpi.mrrHint")}</p>
              </div>
              <div className={card}>
                <p className="text-xs text-slate-400">{t("adminSubs.kpi.pastDue")}</p>
                <p className={cn("mt-1 text-2xl font-bold tabular-nums", kpi.pastDue.length ? "text-red-300" : "text-white")}>{kpi.pastDue.length}</p>
                {kpi.pastDue.length > 0 && <p className="mt-1 text-xs text-red-300">{t("adminSubs.kpi.pastDueHint", { amount: money(kpi.pastDue.reduce((s, r) => s + r.next_charge_cents, 0)) })}</p>}
              </div>
            </div>

            {/* Income from renewals */}
            <section aria-labelledby="income" className="space-y-2">
              <h2 id="income" className="text-sm font-bold text-white">{t("adminSubs.income.title")}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {income.map((i) => (
                  <button
                    key={i.range}
                    onClick={() => {
                      setDayF(null);
                      setRangeF(rangeF === i.range ? "all" : i.range);
                    }}
                    aria-pressed={rangeF === i.range}
                    className={cn(card, "text-left transition-colors hover:border-emerald-500/50", rangeF === i.range && "border-emerald-500/60 bg-emerald-500/5")}
                  >
                    <p className="text-xs text-slate-400">{t(`adminSubs.income.${i.range}`)}</p>
                    <p className="mt-1 text-xl font-bold text-white tabular-nums">{money(i.cents)}</p>
                    <p className="text-xs text-slate-500">{t("adminSubs.income.count", { n: i.n })}</p>
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500">{t("adminSubs.estimate")}</p>
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Calendar */}
              <section aria-labelledby="calendar" className={cn(card, "space-y-3")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="calendar" className="text-sm font-bold text-white">{t("adminSubs.calendar.title")}</h2>
                  <select value={calMonth} onChange={(e) => setCalMonth(e.target.value)} className={cn(control, "py-1.5 capitalize")} aria-label={t("adminSubs.cancels.month")}>
                    {[limaMonth(now), nextMonth(limaMonth(now))].map((m) => (
                      <option key={m} value={m}>
                        {monthName(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500">
                  {Array.from({ length: 7 }, (_, i) => (
                    <span key={i}>{new Intl.DateTimeFormat(loc, { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))}</span>
                  ))}
                  {Array.from({ length: firstWeekday }, (_, i) => (
                    <span key={`e${i}`} />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, i) => {
                    const d = `${calMonth}-${String(i + 1).padStart(2, "0")}`;
                    const v = byDay.get(d);
                    return (
                      <button
                        key={d}
                        disabled={!v}
                        onClick={() => {
                          setRangeF("all");
                          setDayF(dayF === d ? null : d);
                        }}
                        aria-pressed={dayF === d}
                        title={v ? t("adminSubs.calendar.day", { n: v.n, amount: money(v.cents) }) : undefined}
                        className={cn(
                          "flex min-h-12 flex-col items-center justify-start rounded-lg border p-1 text-xs",
                          v ? "border-emerald-500/40 bg-emerald-500/10 text-white hover:bg-emerald-500/20" : "border-slate-800 text-slate-600",
                          d === today && "ring-1 ring-slate-400",
                          dayF === d && "border-emerald-400 bg-emerald-500/30",
                        )}
                      >
                        <span className="font-semibold">{i + 1}</span>
                        {v && <span className="text-[10px] leading-tight text-emerald-300 tabular-nums">{v.n}× {money(v.cents).replace("S/ ", "")}</span>}
                      </button>
                    );
                  })}
                </div>
                {byDay.size === 0 && <p className="text-xs text-slate-500">{t("adminSubs.calendar.empty")}</p>}
              </section>

              {/* Cancellations */}
              <section aria-labelledby="cancels" className={cn(card, "space-y-3")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="cancels" className="text-sm font-bold text-white">{t("adminSubs.cancels.title")}</h2>
                  <select value={cancelMonth} onChange={(e) => setCancelMonth(e.target.value)} className={cn(control, "py-1.5 capitalize")} aria-label={t("adminSubs.cancels.month")}>
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {monthName(m)}
                      </option>
                    ))}
                  </select>
                </div>
                {lost > 0 && <p className="text-xs font-semibold text-amber-300">{t("adminSubs.cancels.lost", { amount: money(lost) })}</p>}
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {t("adminSubs.cancels.requested")} ({requested.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">{t("adminSubs.cancels.requestedHint")}</p>
                  {requested.length === 0 ? (
                    <p className="text-xs text-slate-500">{t("adminSubs.cancels.none")}</p>
                  ) : (
                    <ul className="divide-y divide-slate-800">
                      {requested.map((r) => (
                        <li key={r.workspace_id} className="py-2 text-xs">
                          <p className="font-semibold text-white">{r.name}</p>
                          <p className="text-slate-400">
                            {t("adminSubs.cancels.requestedOn", { date: date(r.cancel_requested_at) })} ·{" "}
                            {r.ended_at ? t("adminSubs.cancels.endedOn", { date: date(r.ended_at) }) : t("adminSubs.cancels.endsOn", { date: date(r.period_end) })} · {t("adminSubs.cancels.months", { n: months(r) })}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {t("adminSubs.cancels.ended")} ({ended.length})
                  </h3>
                  {ended.length === 0 ? (
                    <p className="text-xs text-slate-500">{t("adminSubs.cancels.none")}</p>
                  ) : (
                    <ul className="divide-y divide-slate-800">
                      {ended.map((r) => (
                        <li key={r.workspace_id} className="flex items-start justify-between gap-2 py-2 text-xs">
                          <div>
                            <p className="font-semibold text-white">{r.name}</p>
                            <p className="text-slate-400">
                              {t("adminSubs.cancels.endedOn", { date: date(r.ended_at) })} · {t("adminSubs.cancels.months", { n: months(r) })}
                            </p>
                            {r.end_reason === "payment_failed" && r.last_error && <p className="text-red-300">{r.last_error}</p>}
                          </div>
                          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px]", r.end_reason === "payment_failed" ? STATE_CLS.past_due : STATE_CLS.canceling)}>
                            {t(`adminSubs.cancels.reason.${r.end_reason ?? "canceled"}`)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* Table */}
            <section className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("adminSubs.filters.search")} aria-label={t("adminSubs.filters.search")} className={cn(control, "w-full pl-9")} />
                </div>
                <select value={stateF} onChange={(e) => setStateF(e.target.value as PlanState | "all")} className={control} aria-label={t("adminSubs.filters.state")}>
                  <option value="all">{t("adminSubs.filters.all")}</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>
                      {t(`adminSubs.state.${s}`)}
                    </option>
                  ))}
                </select>
                <select
                  value={dayF ? "all" : rangeF}
                  onChange={(e) => {
                    setDayF(null);
                    setRangeF(e.target.value as Range | "all");
                  }}
                  className={control}
                  aria-label={t("adminSubs.filters.renewal")}
                >
                  <option value="all">{t("adminSubs.filters.anyDate")}</option>
                  {RANGES.map((r) => (
                    <option key={r} value={r}>
                      {t(`adminSubs.income.${r}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>{t("adminSubs.count", { n: filtered.length })}</span>
                {dayF && (
                  <button onClick={() => setDayF(null)} className="text-emerald-400 hover:underline">
                    {date(`${dayF}T17:00:00Z`)} · {t("adminSubs.calendar.clear")}
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800">
                      {(["client", "state", "since", "renewal", "amount", "card", "error"] as const).map((c) => (
                        <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {t(`adminSubs.cols.${c}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                          {t("adminSubs.noRows")}
                        </td>
                      </tr>
                    ) : (
                      filtered.map((r) => (
                        <tr key={r.workspace_id} className="border-b border-slate-800/60 last:border-0">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{r.name}</p>
                            <p className="max-w-[220px] truncate text-xs text-slate-500">{r.owner_email ?? "—"}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px]", STATE_CLS[r.state])}>{t(`adminSubs.state.${r.state}`)}</span>
                            {r.state === "free" && r.ended_at && <p className="mt-1 text-[11px] text-slate-500">{t("adminSubs.ended", { date: date(r.ended_at) })}</p>}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-400">{r.state !== "free" ? date(r.started_at) : "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-300">{renewing(r) ? date(r.period_end) : "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-300 tabular-nums">{r.state !== "free" ? money(r.next_charge_cents) : "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-400">{r.state !== "free" ? (r.card_label ?? "—") : "—"}</td>
                          <td className="max-w-[240px] px-4 py-3 text-xs text-red-300">{r.state === "past_due" ? r.last_error : null}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
