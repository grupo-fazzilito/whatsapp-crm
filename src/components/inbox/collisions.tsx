"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, KeyRound, LogIn, PenLine, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { useRealtimeChanges } from "@/lib/realtime/client";
import type { ComposerMode } from "./message-composer";

// Collisions in the open thread: who else is viewing or typing, the lock on
// a chat someone else attends (ask for access / enter as admin), and the
// requests waiting for the assignee. Server side: src/lib/inbox/collisions.ts.

type WriteState = "free" | "mine" | "granted" | "locked";

export interface CollisionSnapshot {
  state: WriteState;
  canEnter: boolean;
  assignee: { id: string; name: string; available: boolean } | null;
  presence: { user_id: string; name: string; state: "viewing" | "typing"; updated_at: string }[];
  mine: { id: string; status: string } | null;
  requests: { id: string; user_id: string; name: string; created_at: string }[];
}

const HEARTBEAT_MS = 20_000;
const TYPING_IDLE_MS = 6_000;

function post(conversationId: string, state: "viewing" | "typing" | "left") {
  return fetch(`/api/conversations/${conversationId}/collisions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state }),
    keepalive: state === "left",
  }).catch(() => null);
}

/** Snapshot of the conversation's collisions, kept live, plus the typing reporter. */
export function useCollisions({ workspaceId, conversationId, userId }: { workspaceId: string | undefined; conversationId: string; userId: string | undefined }) {
  const [snap, setSnap] = useState<CollisionSnapshot | null>(null);
  const [snapFor, setSnapFor] = useState(conversationId);
  if (snapFor !== conversationId) {
    setSnapFor(conversationId);
    setSnap(null);
  }

  const refresh = useCallback(async () => {
    if (!conversationId) return;
    const res = await fetch(`/api/conversations/${conversationId}/collisions`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json().catch(() => null)) as CollisionSnapshot | null;
    if (data) setSnap(data);
  }, [conversationId]);

  // Coalesce bursts of realtime changes into one read.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefresh = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void refresh(), 400);
  }, [refresh]);

  // Presence: viewing on open, heartbeat while open, left on close.
  const typingUntil = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!userId || !conversationId) return;
    typingUntil.current = 0;
    void post(conversationId, "viewing").then(() => refresh());
    const beat = setInterval(() => {
      void post(conversationId, Date.now() < typingUntil.current ? "typing" : "viewing");
    }, HEARTBEAT_MS);
    const leave = () => void post(conversationId, "left");
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(beat);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [conversationId, userId, refresh]);

  /** Called on every keystroke of a customer reply; posts "typing" at most every few seconds. */
  const reportTyping = useCallback(
    (mode: ComposerMode) => {
      if (mode !== "reply" || !conversationId) return;
      const now = Date.now();
      const wasTyping = now < typingUntil.current;
      typingUntil.current = now + TYPING_IDLE_MS;
      if (!wasTyping) void post(conversationId, "typing");
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => void post(conversationId, "viewing"), TYPING_IDLE_MS);
    },
    [conversationId],
  );

  useRealtimeChanges<{ id?: string; conversation_id?: string; user_id?: string }>({
    workspaceId,
    tables: ["conversation_presence", "conversation_access", "conversations"],
    enabled: !!conversationId && !!userId,
    onChange: (change) => {
      const row = change.eventType === "DELETE" ? change.old : change.new;
      if (change.table === "conversations") {
        if (row.id === conversationId) scheduleRefresh();
        return;
      }
      if (row.conversation_id !== conversationId) return;
      // My own heartbeat changes nothing I see.
      if (change.table === "conversation_presence" && row.user_id === userId) return;
      scheduleRefresh();
    },
  });

  return { snap, refresh, reportTyping };
}

/** "Ana está viendo" / "Ana está escribiendo…" line above the composer. */
export function PresenceLine({ snap }: { snap: CollisionSnapshot | null }) {
  const { t } = useI18n();
  if (!snap || !snap.presence.length) return null;
  const someone = t("inboxpro.collisions.someone");
  const typing = snap.presence.filter((p) => p.state === "typing");
  const viewing = snap.presence.filter((p) => p.state !== "typing");
  // Two people typing a reply in an unassigned chat: warn.
  const warn = typing.length > 0 && snap.state === "free";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-800 bg-slate-900 px-4 py-1.5 text-xs" aria-live="polite">
      {typing.map((p) => (
        <span key={p.user_id} className={warn ? "flex items-center gap-1 text-amber-300" : "flex items-center gap-1 text-primary"}>
          <PenLine className="h-3 w-3" aria-hidden="true" />
          {warn ? t("inboxpro.collisions.alsoTyping", { name: p.name || someone }) : t("inboxpro.collisions.typing", { name: p.name || someone })}
        </span>
      ))}
      {viewing.length > 0 && (
        <span className="flex items-center gap-1 text-slate-400">
          <Eye className="h-3 w-3" aria-hidden="true" />
          {t(viewing.length > 1 ? "inboxpro.collisions.viewingMany" : "inboxpro.collisions.viewing", {
            names: viewing.map((p) => p.name || someone).join(", "),
          })}
        </span>
      )}
    </div>
  );
}

/** Replaces the reply box while someone else attends the chat. */
export function LockedPanel({ conversationId, snap, onChanged }: { conversationId: string; snap: CollisionSnapshot; onChanged: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const name = snap.assignee?.name || t("inboxpro.collisions.someone");
  const pending = snap.mine?.status === "pending";
  const denied = snap.mine?.status === "denied";

  const ask = async (action: "request" | "enter") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => null)) as { state?: WriteState; status?: string | null } | null;
      if (!res.ok) throw new Error();
      if (data?.status === "direct") toast.success(t("inboxpro.collisions.entered", { name }));
      onChanged();
    } catch {
      toast.error(t("inboxpro.collisions.requestFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <UserCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {t("inboxpro.collisions.lockedTitle", { name })}
      </p>
      <p className="mt-1 text-xs text-slate-400">{t("inboxpro.collisions.lockedHint")}</p>
      {pending && <p className="mt-2 text-xs text-amber-300" role="status">{t("inboxpro.collisions.requested", { name })}</p>}
      {denied && <p className="mt-2 text-xs text-red-300" role="status">{t("inboxpro.collisions.denied", { name })}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || pending} onClick={() => void ask("request")}>
          <KeyRound className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {t("inboxpro.collisions.request")}
        </Button>
        {snap.canEnter && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void ask("enter")}>
            <LogIn className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t("inboxpro.collisions.enter")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Requests from teammates to write in my chat: Permitir / Rechazar. */
export function AccessRequests({ conversationId, snap, onChanged }: { conversationId: string; snap: CollisionSnapshot | null; onChanged: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  if (!snap || snap.state !== "mine" || !snap.requests.length) return null;

  const decide = async (requestId: string, allow: boolean) => {
    setBusy(requestId);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request_id: requestId, allow }),
      });
      if (!res.ok && res.status !== 409) throw new Error();
      onChanged();
    } catch {
      toast.error(t("inboxpro.collisions.decideFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2 border-t border-slate-800 bg-slate-900 px-4 py-2" role="region" aria-label={t("inboxpro.collisions.request")}>
      {snap.requests.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2">
          <p className="flex items-center gap-2 text-sm text-white">
            <KeyRound className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {t("inboxpro.collisions.asks", { name: r.name || t("inboxpro.collisions.someone") })}
          </p>
          <div className="flex gap-2">
            <Button size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, true)}>
              {t("inboxpro.collisions.allow")}
            </Button>
            <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>
              {t("inboxpro.collisions.deny")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
