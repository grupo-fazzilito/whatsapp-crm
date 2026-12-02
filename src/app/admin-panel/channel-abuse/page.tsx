"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { AdminShell } from "../admin-shell";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { CHANNEL_TYPE_LABELS } from "@/lib/channels/capabilities";
import type { ChannelType } from "@/lib/channels/types";
import type { ReusedChannel, ReusedChannelRow } from "@/lib/billing/channel-abuse";

interface Data {
  channels: ReusedChannel[];
  registered: number;
}

/** Channels connected in more than one business, with a button to take a free business's credits. */
export default function AdminChannelAbusePage() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lc = locale === "en" ? "en-US" : "es-PE";
  const nf = new Intl.NumberFormat(lc);
  const fmt = (iso: string) => new Intl.DateTimeFormat(lc, { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(iso));

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/channel-abuse", { cache: "no-store" }).catch(() => null);
    if (r?.ok) {
      setData(await r.json());
      setFailed(false);
    } else setFailed(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    void load();
  }, [load]);

  const remove = async (row: ReusedChannelRow) => {
    if (!window.confirm(t("channelAbuse.confirm", { n: nf.format(row.balance), name: row.workspace_name ?? row.workspace_id }))) return;
    setBusy(row.workspace_id);
    setError(null);
    const r = await fetch("/api/admin/channel-abuse/remove-credits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspace_id: row.workspace_id }),
    }).catch(() => null);
    setBusy(null);
    if (!r?.ok) setError(t("channelAbuse.error"));
    void load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <ShieldAlert className="size-6 text-emerald-400" aria-hidden /> {t("channelAbuse.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{t("channelAbuse.subtitle")}</p>
          {data && <p className="mt-1 text-xs text-slate-500">{t("channelAbuse.registered", { n: nf.format(data.registered) })}</p>}
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        {failed ? (
          <p className="text-sm text-red-400">{t("channelAbuse.loadError")}</p>
        ) : !data ? (
          <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-slate-400" aria-label={t("common.loading")} /></div>
        ) : data.channels.length === 0 ? (
          <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">{t("channelAbuse.empty")}</p>
        ) : (
          <div className="space-y-4">
            {data.channels.map((ch) => (
              <section key={`${ch.type}:${ch.external_id}`} className="rounded-xl border border-slate-800 bg-slate-900">
                <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 px-4 py-3">
                  <p className="text-sm font-semibold text-white">
                    {CHANNEL_TYPE_LABELS[ch.type as ChannelType] ?? ch.type}
                    <span className="ml-2 font-mono text-xs font-normal text-slate-400">{ch.external_id}</span>
                  </p>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">{t("channelAbuse.accounts", { n: ch.rows.length })}</span>
                </header>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                        <th scope="col" className="px-4 py-2 font-medium">{t("channelAbuse.business")}</th>
                        <th scope="col" className="px-4 py-2 font-medium">{t("channelAbuse.owner")}</th>
                        <th scope="col" className="px-4 py-2 font-medium">{t("channelAbuse.connectedOn")}</th>
                        <th scope="col" className="px-4 py-2 font-medium">{t("channelAbuse.plan")}</th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">{t("channelAbuse.balance")}</th>
                        <th scope="col" className="px-4 py-2"><span className="sr-only">{t("channelAbuse.removeCredits")}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {ch.rows.map((r) => (
                        <tr key={r.workspace_id} className="align-top">
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-white">{r.workspace_name ?? "—"}</p>
                            <p className="text-xs text-slate-500">
                              {!r.exists ? t("channelAbuse.deleted") : r.connected ? t("channelAbuse.current") : r.handle ?? ""}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-xs">{r.owner_email ?? "—"}</td>
                          <td className="px-4 py-2.5 text-xs whitespace-nowrap">{fmt(r.first_seen_at)}</td>
                          <td className="px-4 py-2.5">
                            {r.exists && (
                              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", r.paid ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-700/60 text-slate-300")}>
                                {r.paid ? t("channelAbuse.paid") : t("channelAbuse.free")}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.exists ? nf.format(r.balance) : "—"}</td>
                          <td className="px-4 py-2.5 text-right">
                            {r.exists && (r.paid ? (
                              <span className="text-xs text-slate-500">{t("channelAbuse.paidHint")}</span>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <button
                                  type="button"
                                  disabled={busy === r.workspace_id || r.balance <= 0}
                                  onClick={() => void remove(r)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 disabled:opacity-50"
                                >
                                  {busy === r.workspace_id && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                                  {t("channelAbuse.removeCredits")}
                                </button>
                                {r.abuse_notice_at && <span className="text-[11px] text-slate-500">{t("channelAbuse.removed", { date: fmt(r.abuse_notice_at) })}</span>}
                              </div>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
