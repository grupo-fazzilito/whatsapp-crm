"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BellRing, Coins, Loader2, Plus, Trash2 } from "lucide-react";
import { useI18n, useT } from "@/i18n/client";
import { useWorkspace } from "@/hooks/use-workspace";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/components/business/api";
import { cn } from "@/lib/utils";
import {
  DEFAULT_REMINDERS,
  REMINDER_MAX_COUNT,
  REMINDER_OFFSETS,
  REMINDER_PLACEHOLDERS,
  REMINDER_TEXT_MAX,
  isLongReminder,
  reminderOffsetLabel,
  type ReminderSettings,
} from "@/lib/bookings/reminder-settings";

interface Loaded {
  settings: ReminderSettings;
  /** Default texts; `soon` has "{in}" where the offset goes. */
  defaults: { long: string; soon: string };
  whatsapp: boolean;
  template: { id: string; status: string; rejection_reason: string | null } | null;
}

/** One reminder on the screen; `key` keeps React rows stable while the time changes. */
interface Row {
  key: number;
  minutes: number;
  text: string;
  /** Custom text open (otherwise the default text is used). */
  custom: boolean;
}

const STATUS_VARIANT: Record<string, string> = {
  Approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Pending: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  Rejected: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
};

/** Automations → Reminders: the business's booking reminders (add, remove, when and text) and the WhatsApp template. */
export default function RemindersPage() {
  const t = useT();
  const lang = useI18n().locale === "en" ? "en" : "es";
  const { can, label, modules, refresh } = useWorkspace();
  const isAdmin = can("admin");
  const [data, setData] = useState<Loaded | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const nextKey = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/business/reminders", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const body = (await res.json()) as Loaded;
    setData(body);
    setRows(body.settings.list.map((r) => ({ key: nextKey.current++, minutes: r.minutes, text: r.text ?? "", custom: !!r.text })));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const booking = label("booking").toLowerCase();

  if (!modules.bookings) {
    return <p className="text-sm text-muted-foreground">{t("bookings.sendSchedule.bookingsOff")}</p>;
  }
  if (!data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label={t("common.loading")} />
      </div>
    );
  }

  const before = (minutes: number) => t("bookings.reminders.page.before", { time: reminderOffsetLabel(minutes, lang) });
  const defaultText = (minutes: number) => (isLongReminder(minutes) ? data.defaults.long : data.defaults.soon.replace("{in}", reminderOffsetLabel(minutes, lang)));
  const update = (key: number, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const add = () => {
    const used = new Set(rows.map((r) => r.minutes));
    // The usual ones first (24 h, 4 h, 2 h), then 1 hour, then the first free time.
    const minutes = [...DEFAULT_REMINDERS, 60, ...REMINDER_OFFSETS].find((m) => !used.has(m));
    if (minutes == null) return;
    setRows((prev) => [...prev, { key: nextKey.current++, minutes, text: "", custom: false }].sort((a, b) => b.minutes - a.minutes));
  };

  const save = async () => {
    setSaving(true);
    try {
      const list = rows.map((r) => (r.custom && r.text.trim() ? { minutes: r.minutes, text: r.text.trim() } : { minutes: r.minutes }));
      await api("/api/business/workspace", { method: "PATCH", body: { settings: { booking_reminders: { list } } } });
      toast.success(t("bookings.reminders.page.saved"));
      await refresh();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const tplStatus = data.template?.status ?? "none";

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold text-foreground">{t("bookings.reminders.page.title", { bookings: label("bookingPlural") })}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("bookings.reminders.page.description", { booking })}</p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Coins className="h-4 w-4 text-primary" aria-hidden="true" />
          {t("bookings.reminders.page.cost")}
        </p>
        {!isAdmin && <p className="mt-2 text-sm text-muted-foreground">{t("bookings.reminders.page.readOnly")}</p>}
      </div>

      <section className="grid gap-3">
        <p className="text-xs text-muted-foreground">{t("bookings.reminders.page.kindHelp", { booking })}</p>
        {rows.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("bookings.reminders.page.empty")}</p>}
        {rows.map((row) => {
          const id = `reminder-text-${row.key}`;
          const whenId = `reminder-when-${row.key}`;
          const taken = new Set(rows.filter((r) => r.key !== row.key).map((r) => r.minutes));
          return (
            <div key={row.key} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
                  <label htmlFor={whenId} className="sr-only">
                    {t("bookings.reminders.page.when")}
                  </label>
                  <Select
                    value={String(row.minutes)}
                    disabled={!isAdmin}
                    onValueChange={(v) => setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, minutes: Number(v) } : r)).sort((a, b) => b.minutes - a.minutes))}
                  >
                    <SelectTrigger id={whenId} className="h-9 w-60 font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {REMINDER_OFFSETS.filter((m) => !taken.has(m))
                        .reverse()
                        .map((m) => (
                          <SelectItem key={m} value={String(m)}>
                            {before(m)}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                {isAdmin && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                    aria-label={`${t("bookings.reminders.page.remove")}: ${before(row.minutes)}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <div className="mt-3 grid gap-2">
                {row.custom ? (
                  <>
                    <label htmlFor={id} className="text-sm font-medium text-foreground">
                      {t("bookings.reminders.page.customText")}
                    </label>
                    <Textarea id={id} rows={4} maxLength={REMINDER_TEXT_MAX} value={row.text} disabled={!isAdmin} onChange={(e) => update(row.key, { text: e.target.value })} />
                    <p className="text-xs text-muted-foreground">
                      {t("bookings.reminders.page.placeholders", { list: REMINDER_PLACEHOLDERS.map((p) => `{${p}}`).join(" ") })}
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        className="justify-self-start text-xs font-medium text-primary underline-offset-2 hover:underline"
                        onClick={() => update(row.key, { custom: false })}
                      >
                        {t("bookings.reminders.page.reset")}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">{t("bookings.reminders.page.defaultText")}</p>
                    <p className="whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-sm text-foreground">{defaultText(row.minutes)}</p>
                    {isAdmin && (
                      <button
                        type="button"
                        className="justify-self-start text-xs font-medium text-primary underline-offset-2 hover:underline"
                        onClick={() =>
                          update(row.key, {
                            custom: true,
                            text: row.text.trim() ? row.text : t(`bookings.reminders.suggested.${isLongReminder(row.minutes) ? "long" : "soon"}`),
                          })
                        }
                      >
                        {t("bookings.reminders.page.useSuggested")}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={add} disabled={rows.length >= REMINDER_MAX_COUNT}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("bookings.reminders.page.add")}
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {t("bookings.reminders.page.save")}
            </Button>
            {rows.length >= REMINDER_MAX_COUNT && <p className="text-xs text-muted-foreground">{t("bookings.reminders.page.max", { n: REMINDER_MAX_COUNT })}</p>}
          </div>
        )}
      </section>

      <section className="max-w-3xl rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-foreground">{t("bookings.reminders.page.template.title")}</h2>
          {data.whatsapp && (
            <Badge variant="outline" className={cn(STATUS_VARIANT[tplStatus])}>
              {t(`bookings.reminders.page.template.status.${tplStatus}`)}
            </Badge>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t("bookings.reminders.page.template.description")}</p>
        {!data.whatsapp ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("bookings.reminders.page.template.noWhatsapp")}</p>
        ) : (
          <>
            {data.template?.rejection_reason && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{data.template.rejection_reason}</p>}
            {data.template && (
              <Link href={`/settings/templates/${data.template.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")}>
                {t("bookings.reminders.page.template.open")}
              </Link>
            )}
          </>
        )}
      </section>
    </div>
  );
}
