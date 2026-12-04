"use client";

import { useState } from "react";
import { format } from "date-fns";
import { es as esLocale, enUS } from "date-fns/locale";
import { AlarmClock, BellRing } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Snooze a conversation from the thread header: it leaves the inbox views
// until then (or until the customer writes) and the cron brings it back with
// a notice. Server side: src/lib/inbox/snooze.ts.

export type SnoozePreset = "1h" | "3h" | "tomorrow" | "nextWeek";
export const SNOOZE_PRESETS: SnoozePreset[] = ["1h", "3h", "tomorrow", "nextWeek"];

/** The moment a preset means, in the browser's time: tomorrow and next Monday at 9:00. */
export function presetTime(preset: SnoozePreset, now: Date): Date {
  const d = new Date(now);
  if (preset === "1h") return new Date(now.getTime() + 3600_000);
  if (preset === "3h") return new Date(now.getTime() + 3 * 3600_000);
  d.setHours(9, 0, 0, 0);
  if (preset === "tomorrow") d.setDate(d.getDate() + 1);
  else d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  return d;
}

/** "2026-12-05T09:00" for a datetime-local input. */
function localInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function postSnooze(conversationId: string, until: Date | null): Promise<string | null | undefined> {
  const res = await fetch(`/api/conversations/${conversationId}/snooze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ until: until ? until.toISOString() : null }),
  }).catch(() => null);
  if (!res?.ok) return undefined;
  const data = (await res.json().catch(() => null)) as { snoozed_until?: string | null } | null;
  return data?.snoozed_until ?? null;
}

export function useSnoozeLabel() {
  const { locale } = useI18n();
  return (iso: string) => format(new Date(iso), "EEE d MMM, HH:mm", { locale: locale === "es" ? esLocale : enUS });
}

/** Header button: presets, a custom date, or wake now. */
export function SnoozeButton({
  conversationId,
  snoozedUntil,
  onChange,
}: {
  conversationId: string;
  snoozedUntil: string | null;
  onChange: (until: string | null) => void;
}) {
  const { t } = useI18n();
  const label = useSnoozeLabel();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = async (until: Date | null) => {
    setBusy(true);
    const res = await postSnooze(conversationId, until);
    setBusy(false);
    if (res === undefined) {
      toast.error(t("inboxpro.snooze.failed"));
      return;
    }
    setOpen(false);
    onChange(res);
    toast.success(res ? t("inboxpro.snooze.done", { when: label(res) }) : t("inboxpro.snooze.woken"));
  };

  const now = new Date();
  const itemClass = "flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-50";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={snoozedUntil ? t("inboxpro.snooze.until", { when: label(snoozedUntil) }) : t("inboxpro.snooze.button")}
        title={snoozedUntil ? t("inboxpro.snooze.until", { when: label(snoozedUntil) }) : t("inboxpro.snooze.button")}
        className={cn(
          "inline-flex h-7 items-center justify-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors",
          snoozedUntil ? "border-amber-500/50 bg-amber-500/10 text-amber-300" : "border-slate-600 text-slate-200 hover:bg-slate-800",
        )}
      >
        <AlarmClock className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{snoozedUntil ? t("inboxpro.snooze.snoozed") : t("inboxpro.snooze.button")}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 border-slate-700 bg-slate-800 p-2">
        <p className="px-2 pb-1 text-xs font-medium text-slate-400">{t("inboxpro.snooze.title")}</p>
        {SNOOZE_PRESETS.map((p) => {
          const at = presetTime(p, now);
          return (
            <button key={p} type="button" disabled={busy} className={itemClass} onClick={() => void apply(at)}>
              <span>{t(`inboxpro.snooze.preset.${p}`)}</span>
              <span className="text-xs text-slate-400">{label(at.toISOString())}</span>
            </button>
          );
        })}
        <form
          className="mt-2 flex items-center gap-2 border-t border-slate-700 px-2 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom) void apply(new Date(custom));
          }}
        >
          <label className="sr-only" htmlFor={`snooze-${conversationId}`}>
            {t("inboxpro.snooze.custom")}
          </label>
          <input
            id={`snooze-${conversationId}`}
            type="datetime-local"
            value={custom}
            min={localInput(now)}
            onChange={(e) => setCustom(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
          />
          <button type="submit" disabled={busy || !custom} className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50">
            {t("inboxpro.snooze.apply")}
          </button>
        </form>
        {snoozedUntil && (
          <button type="button" disabled={busy} className={cn(itemClass, "mt-1 border-t border-slate-700 pt-2 text-amber-300")} onClick={() => void apply(null)}>
            <span className="flex items-center gap-2">
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              {t("inboxpro.snooze.wake")}
            </span>
          </button>
        )}
        <p className="px-2 pt-2 text-[11px] text-slate-400">{t("inboxpro.snooze.hint")}</p>
      </PopoverContent>
    </Popover>
  );
}
