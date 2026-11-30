"use client";

import { useState } from "react";
import { Check, Loader2, PlugZap, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Props =
  | { mode: "error"; message: string }
  | { mode: "consent"; appName: string; email: string; businesses: { id: string; name: string }[]; params: Record<string, string>; redirectHost: string };

export function ConsentForm(props: Props) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState(props.mode === "consent" ? props.businesses[0]?.id ?? "" : "");

  const card = "w-full max-w-md border-[var(--m-border-primary)] bg-[var(--m-bg-glass)] shadow-[var(--m-shadow-card)] backdrop-blur-xl relative z-10 p-2";

  if (props.mode === "error") {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <Card className={card}>
          <CardHeader className="items-center pt-6 text-center">
            <CardTitle className="text-lg font-bold text-[var(--m-text-heading)]">{t("mcp.consent.errorTitle")}</CardTitle>
            <CardDescription className="mt-1 text-xs text-[var(--m-text-tertiary)]">{props.message}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  async function decide(decision: "approve" | "deny") {
    if (props.mode !== "consent") return;
    setBusy(decision);
    setError(null);
    const body = new FormData();
    for (const [k, v] of Object.entries(props.params)) body.set(k, v);
    body.set("decision", decision);
    body.set("workspace_id", workspace);
    try {
      const res = await fetch("/api/oauth/authorize", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { redirect_to?: string; error_description?: string };
      if (data.redirect_to) {
        window.location.assign(data.redirect_to);
        return;
      }
      setError(data.error_description || t("mcp.consent.failed"));
    } catch {
      setError(t("mcp.consent.failed"));
    }
    setBusy(null);
  }

  const can = ["read", "configure", "reply", "credits"] as const;
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className={card}>
        <CardHeader className="items-center pb-3 pt-6 text-center">
          <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <PlugZap className="size-6" aria-hidden />
          </span>
          <CardTitle className="text-lg font-bold text-[var(--m-text-heading)]">{t("mcp.consent.title", { app: props.appName })}</CardTitle>
          <CardDescription className="mt-1 text-xs text-[var(--m-text-tertiary)]">{t("mcp.consent.signedAs", { email: props.email })}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-6 text-sm text-[var(--m-text-secondary)]">
          <div className="space-y-1.5">
            <label htmlFor="mcp-business" className="text-xs font-bold">
              {t("mcp.consent.business")}
            </label>
            <select
              id="mcp-business"
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              className="h-9.5 w-full rounded-lg border border-[var(--m-input-border)] bg-[var(--m-input-bg)] px-3 text-xs text-[var(--m-text-primary)]"
            >
              {props.businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold">{t("mcp.consent.canTitle", { app: props.appName })}</p>
            <ul className="space-y-1.5 text-xs">
              {can.map((k) => (
                <li key={k} className="flex gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-400" aria-hidden />
                  <span>{t(`mcp.consent.can.${k}`)}</span>
                </li>
              ))}
              <li className="flex gap-2">
                <X className="mt-0.5 size-3.5 shrink-0 text-red-400" aria-hidden />
                <span>{t("mcp.consent.cannot")}</span>
              </li>
            </ul>
          </div>
          <p className="rounded-lg border border-[var(--m-border-primary)] bg-[var(--m-bg-secondary)] p-3 text-[11px] leading-relaxed">{t("mcp.consent.log")}</p>
          {error && <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => decide("deny")}
              disabled={!!busy}
              className="flex-1 rounded-lg border border-[var(--m-border-primary)] px-4 py-2 text-xs font-semibold hover:text-[var(--m-text-heading)] disabled:opacity-60"
            >
              {busy === "deny" ? <Loader2 className="mx-auto size-4 animate-spin" /> : t("mcp.consent.deny")}
            </button>
            <button
              type="button"
              onClick={() => decide("approve")}
              disabled={!!busy || !workspace}
              className="flex-1 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400 disabled:opacity-60"
            >
              {busy === "approve" ? <Loader2 className="mx-auto size-4 animate-spin" /> : t("mcp.consent.approve")}
            </button>
          </div>
          <p className="text-center text-[11px] text-[var(--m-text-muted)]">{t("mcp.consent.redirectNote", { host: props.redirectHost })}</p>
        </CardContent>
      </Card>
    </div>
  );
}
