"use client";

import { useEffect, useState } from "react";
import { Bell, Mail } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { ADMIN_NOTIFICATION_TYPES, isEmailAddress, type AdminNotificationType } from "@/lib/admin/notifications";

/** Admin settings → which platform events notify the admins. Saved on each toggle. */
export function AdminNotificationsCard() {
  const { t } = useI18n();
  const [disabled, setDisabled] = useState<AdminNotificationType[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [email, setEmail] = useState(true);
  const [emailTo, setEmailTo] = useState("");
  const [savedTo, setSavedTo] = useState("");

  useEffect(() => {
    fetch("/api/admin/notifications/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { disabled: [] }))
      .then((d: { disabled: AdminNotificationType[]; email?: boolean; email_to?: string }) => {
        setDisabled(d.disabled);
        setEmail(d.email ?? true);
        setEmailTo(d.email_to ?? "");
        setSavedTo(d.email_to ?? "");
      })
      .catch(() => setDisabled([]));
  }, []);

  async function save(patch: Record<string, unknown>): Promise<boolean> {
    const res = await fetch("/api/admin/notifications/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    setStatus(res?.ok ? t("admin.notify.saved") : t("common.error"));
    setTimeout(() => setStatus(null), 2000);
    return !!res?.ok;
  }

  async function toggle(type: AdminNotificationType, on: boolean) {
    const next = on ? (disabled ?? []).filter((x) => x !== type) : [...(disabled ?? []), type];
    setDisabled(next);
    await save({ disabled: next });
  }

  async function toggleEmail(on: boolean) {
    setEmail(on);
    await save({ email: on });
  }

  async function saveEmailTo() {
    if (!isEmailAddress(emailTo)) {
      setStatus(t("admin.notify.emailInvalid"));
      return;
    }
    if (await save({ email_to: emailTo.trim() })) setSavedTo(emailTo.trim());
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4" aria-labelledby="notif-title">
      <div>
        <h2 id="notif-title" className="text-sm font-bold text-white flex items-center gap-2">
          <Bell className="size-4 text-emerald-400" aria-hidden /> {t("admin.notify.settingsTitle")}
        </h2>
        <p className="mt-1 text-xs text-slate-400">{t("admin.notify.settingsBody")}</p>
      </div>
      {disabled && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {ADMIN_NOTIFICATION_TYPES.map((type) => {
            const id = `notif-${type.replace(/\./g, "-")}`;
            return (
              <li key={type}>
                <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/50">
                  <input
                    id={id}
                    type="checkbox"
                    className="size-4 accent-emerald-500"
                    checked={!disabled.includes(type)}
                    onChange={(e) => void toggle(type, e.target.checked)}
                  />
                  {t(`admin.notify.types.${type.replace(/\./g, "_")}.label`)}
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {disabled && (
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <label htmlFor="notif-email" className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-200">
            <input id="notif-email" type="checkbox" className="size-4 accent-emerald-500" checked={email} onChange={(e) => void toggleEmail(e.target.checked)} />
            <Mail className="size-4 text-emerald-400" aria-hidden /> {t("admin.notify.emailToggle")}
          </label>
          <p className="text-xs text-slate-400">{t("admin.notify.emailHelp")}</p>
          {email && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="grid gap-1">
                <label htmlFor="notif-email-to" className="text-xs text-slate-400">{t("admin.notify.emailTo")}</label>
                <input
                  id="notif-email-to"
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-72 max-w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void saveEmailTo()}
                disabled={emailTo.trim() === savedTo}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                {t("admin.notify.emailSave")}
              </button>
            </div>
          )}
        </div>
      )}
      <p role="status" className="min-h-4 text-xs text-emerald-400">{status ?? ""}</p>
    </section>
  );
}
