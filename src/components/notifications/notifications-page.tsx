"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { es as esLocale, enUS } from "date-fns/locale";
import { CheckCheck, Info, Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { AppNotification, NotificationType } from "@/lib/inbox/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TYPE_ICON } from "./notification-bell";

// Every notification of the person, with date, type and unread filters.
// Server: GET/PATCH /api/notifications. The header bell shows the latest.

type Preset = "today" | "7d" | "30d" | "all" | "custom";
const TYPES: NotificationType[] = ["mention", "assigned", "transferred", "handover", "access", "order", "billing", "report", "system"];
const PAGE = 50;

const day = (d: Date) => format(d, "yyyy-MM-dd");
/** Local day "yyyy-MM-dd" → its start (or the next day's start) as an instant. */
function dayStart(value: string, next = false): string | null {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d + (next ? 1 : 0)).toISOString();
}

function rangeOf(preset: Preset, from: string, to: string): { from: string | null; to: string | null } {
  const today = new Date();
  if (preset === "all") return { from: null, to: null };
  if (preset === "custom") return { from: from ? dayStart(from) : null, to: to ? dayStart(to, true) : null };
  const days = preset === "today" ? 0 : preset === "7d" ? 6 : 29;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return { from: start.toISOString(), to: null };
}

export function NotificationsPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const dateLocale = locale === "es" ? esLocale : enUS;
  const [preset, setPreset] = useState<Preset>("7d");
  const [from, setFrom] = useState(() => day(new Date(Date.now() - 6 * 86400_000)));
  const [to, setTo] = useState(() => day(new Date()));
  const [type, setType] = useState<NotificationType | "">("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const query = useMemo(() => {
    const r = rangeOf(preset, from, to);
    const q = new URLSearchParams({ limit: String(PAGE) });
    if (r.from) q.set("from", r.from);
    if (r.to) q.set("to", r.to);
    if (type) q.set("type", type);
    if (onlyUnread) q.set("unread", "1");
    return q;
  }, [preset, from, to, type, onlyUnread]);

  const fetchPage = useCallback(
    async (before: string | null) => {
      const q = new URLSearchParams(query);
      if (before) q.set("before", before);
      const res = await fetch(`/api/notifications?${q}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      return (await res.json()) as { notifications: AppNotification[]; unread: number; next_before: string | null };
    },
    [query],
  );

  useEffect(() => {
    let alive = true;
    void (async () => {
      setLoading(true);
      setFailed(false);
      try {
        const data = await fetchPage(null);
        if (!alive) return;
        setItems(data.notifications);
        setUnread(data.unread);
        setNext(data.next_before);
      } catch {
        if (alive) setFailed(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [fetchPage]);

  const loadMore = async () => {
    if (!next) return;
    setLoading(true);
    try {
      const data = await fetchPage(next);
      setItems((prev) => [...prev, ...data.notifications.filter((n) => !prev.some((p) => p.id === n.id))]);
      setNext(data.next_before);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (body: { ids: string[] } | { all: true }) => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (!n.read_at && ("all" in body || body.ids.includes(n.id)) ? { ...n, read_at: now } : n)));
    const res = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { unread?: number } | null;
    if (typeof data?.unread === "number") setUnread(data.unread);
  };

  const open = (n: AppNotification) => {
    if (!n.read_at) void markRead({ ids: [n.id] });
    if (!n.link) return;
    if (n.link.startsWith("/api/")) window.location.assign(n.link);
    else router.push(n.link);
  };

  // Grouped by local day, newest first.
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: AppNotification[] }[] = [];
    for (const n of items) {
      const d = new Date(n.created_at);
      const key = day(d);
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: format(d, locale === "es" ? "EEEE d 'de' MMMM yyyy" : "EEEE, MMMM d, yyyy", { locale: dateLocale }), items: [] };
        out.push(g);
      }
      g.items.push(n);
    }
    return out;
  }, [items, locale, dateLocale]);

  const presets: Preset[] = ["today", "7d", "30d", "all", "custom"];
  const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("inboxpro.notifications.pageHelp", { n: String(unread) })}</p>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => void markRead({ all: true })}>
            <CheckCheck className="mr-1.5 size-4" aria-hidden="true" />
            {t("inboxpro.notifications.markAll")}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-4">
          <div className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t("inboxpro.notifications.filters.period")}</span>
            <div role="radiogroup" aria-label={t("inboxpro.notifications.filters.period")} className="inline-flex flex-wrap rounded-md border border-border p-0.5">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={preset === p}
                  onClick={() => setPreset(p)}
                  className={cn(
                    "h-8 rounded px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    preset === p ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(`inboxpro.notifications.filters.${p}`)}
                </button>
              ))}
            </div>
          </div>
          {preset === "custom" && (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="notif-from" className="text-xs">{t("inboxpro.notifications.filters.from")}</Label>
                <Input id="notif-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="notif-to" className="text-xs">{t("inboxpro.notifications.filters.to")}</Label>
                <Input id="notif-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" />
              </div>
            </>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="notif-type" className="text-xs">{t("inboxpro.notifications.filters.type")}</Label>
            <select id="notif-type" className={selectClass} value={type} onChange={(e) => setType(e.target.value as NotificationType | "")}>
              <option value="">{t("inboxpro.notifications.filters.allTypes")}</option>
              {TYPES.map((ty) => (
                <option key={ty} value={ty}>
                  {t(`inboxpro.notifications.types.${ty}`)}
                </option>
              ))}
            </select>
          </div>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} className="size-4 accent-primary" />
            {t("inboxpro.notifications.filters.unread")}
          </label>
        </CardContent>
      </Card>

      {failed && <p className="text-sm text-red-600" role="alert">{t("inboxpro.notifications.failed")}</p>}
      {!loading && !failed && items.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("inboxpro.notifications.emptyFiltered")}</p>
      )}

      {groups.map((g) => (
        <section key={g.key} aria-label={g.label}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground first-letter:uppercase">{g.label}</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {g.items.map((n) => {
              const Icon = TYPE_ICON[n.type] ?? Info;
              const isUnread = !n.read_at;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={cn("flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none", isUnread && "bg-primary/5")}
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm text-foreground", isUnread && "font-semibold")}>{n.title}</span>
                      {n.body && <span className="block text-sm text-muted-foreground">{n.body}</span>}
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {format(new Date(n.created_at), "HH:mm", { locale: dateLocale })} · {t(`inboxpro.notifications.types.${n.type}`)}
                      </span>
                    </span>
                    {isUnread && (
                      <span className="mt-2 size-2 shrink-0 rounded-full bg-primary">
                        <span className="sr-only">{t("inboxpro.notifications.unreadItem")}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {loading && (
        <p className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t("common.loading")}
        </p>
      )}
      {!loading && next && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => void loadMore()}>
            {t("inboxpro.notifications.loadMore")}
          </Button>
        </div>
      )}
    </div>
  );
}
