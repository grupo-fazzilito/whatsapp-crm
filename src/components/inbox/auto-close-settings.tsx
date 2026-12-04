"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { Label } from "@/components/ui/label";
import { AUTO_CLOSE_HOURS } from "@/lib/inbox/auto-close-rules";

// Settings card body: close conversations by themselves after X hours with
// no answer from the customer. Server: /api/inbox/auto-close.

export function AutoCloseSettings({ canEdit, selectClass }: { canEdit: boolean; selectClass: string }) {
  const { t } = useI18n();
  const [hours, setHours] = useState<number | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetch("/api/inbox/auto-close", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hours?: number | null } | null) => alive && setHours(d?.hours ?? null))
      .catch(() => alive && setHours(null));
    return () => {
      alive = false;
    };
  }, []);

  const save = async (next: number | null) => {
    const before = hours;
    setHours(next);
    setSaving(true);
    try {
      const res = await fetch("/api/inbox/auto-close", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hours: next }) });
      if (!res.ok) throw new Error();
      toast.success(t("inboxpro.autoClose.saved"));
    } catch {
      setHours(before);
      toast.error(t("inboxpro.autoClose.failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-1.5 sm:max-w-sm">
      <Label htmlFor="auto-close-hours">{t("inboxpro.autoClose.label")}</Label>
      <select
        id="auto-close-hours"
        className={selectClass}
        value={hours === undefined ? "" : String(hours ?? "off")}
        disabled={!canEdit || saving || hours === undefined}
        onChange={(e) => void save(e.target.value === "off" ? null : Number(e.target.value))}
      >
        <option value="off">{t("inboxpro.autoClose.off")}</option>
        {AUTO_CLOSE_HOURS.map((h) => (
          <option key={h} value={h}>
            {h >= 24 ? t("inboxpro.autoClose.days", { n: String(h / 24) }) : t("inboxpro.autoClose.hours", { n: String(h) })}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">{t("inboxpro.autoClose.help")}</p>
    </div>
  );
}
