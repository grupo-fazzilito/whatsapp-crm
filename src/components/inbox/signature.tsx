"use client";

import { useEffect, useState } from "react";
import { PenLine } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useWorkspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils";

// Agent signature in the composer: when the business signs replies
// (Settings → Teams), each agent can turn it off for their own messages.
// The choice is remembered on this device. Rules: lib/inbox/signature.ts.

const OFF_KEY = "whasalia.signature.off";
const cache = new Map<string, Promise<string | null>>();

function fetchName(wsId: string): Promise<string | null> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch("/api/inbox/signature", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { name?: string | null } | null) => d?.name ?? null)
      .catch(() => null);
    cache.set(wsId, p);
    setTimeout(() => cache.delete(wsId), 60_000);
  }
  return p;
}

/** How my replies are signed: the name (null = not signed) and my on/off switch. */
export function useSignature() {
  const { workspace } = useWorkspace();
  const wsId = workspace?.id;
  const [state, setState] = useState<{ ws: string; name: string | null } | null>(null);
  // The switch only shows once the name arrived (client side), so reading
  // localStorage up front can't mismatch the server render.
  const [on, setOnState] = useState(() => typeof window === "undefined" || localStorage.getItem(OFF_KEY) !== "1");
  useEffect(() => {
    if (!wsId) return;
    let alive = true;
    void fetchName(wsId).then((name) => alive && setState({ ws: wsId, name }));
    return () => {
      alive = false;
    };
  }, [wsId]);

  const setOn = (v: boolean) => {
    setOnState(v);
    if (v) localStorage.removeItem(OFF_KEY);
    else localStorage.setItem(OFF_KEY, "1");
  };
  const name = state && state.ws === wsId ? state.name : null;
  return { name, on, setOn, active: !!name && on };
}

/** "Firmar como Ana" switch next to the reply / note tabs. */
export function SignatureToggle({ name, on, onChange }: { name: string | null; on: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  if (!name) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      title={t("inboxpro.signature.toggleHint")}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        on ? "border-primary/50 bg-primary/15 text-primary" : "border-slate-700 bg-slate-800 text-slate-400 hover:text-white",
      )}
    >
      <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
      {t("inboxpro.signature.toggle", { name })}
    </button>
  );
}
