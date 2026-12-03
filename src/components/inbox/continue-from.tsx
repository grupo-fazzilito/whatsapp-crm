"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Loader2, PhoneForwarded } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { OPEN_CONVERSATION_EVENT } from "@/components/notifications/events";

interface ContinueOption {
  channel_id: string;
  name: string;
  display_handle: string | null;
  conversation_id: string | null;
  taken: boolean;
}

const PENDING_TEMPLATE_KEY = "inbox:pending-template";

/** The thread of `conversationId` should open the template picker once it shows. */
export function takePendingTemplate(conversationId: string): boolean {
  try {
    if (sessionStorage.getItem(PENDING_TEMPLATE_KEY) !== conversationId) return false;
    sessionStorage.removeItem(PENDING_TEMPLATE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * A WhatsApp chat whose number was deleted or disconnected: «Continuar desde
 * <número conectado>» opens (or creates) the chat with the same customer on
 * a connected number and jumps there; with the 24 h window closed there, the
 * template picker opens. The old chat stays readable with this link.
 */
export function ContinueFromBanner({
  conversationId,
  onOpenTemplatesHere,
}: {
  conversationId: string;
  /** The chat itself was moved to the number (no new chat): ask for a template here. */
  onOpenTemplatesHere: () => void;
}) {
  const t = useT();
  const [options, setOptions] = useState<ContinueOption[]>([]);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/conversations/${conversationId}/continue`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { stuck?: boolean; options?: ContinueOption[] } | null) => {
        if (cancelled || !data?.stuck) return;
        const list = data.options ?? [];
        setOptions(list);
        setChoice(list.find((o) => !o.taken)?.channel_id ?? "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  const usable = options.filter((o) => !o.taken);
  if (usable.length === 0) return null;
  const selected = usable.find((o) => o.channel_id === choice) ?? usable[0];
  const label = (o: ContinueOption) => o.display_handle || o.name;

  const go = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/continue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel_id: selected.channel_id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error === "not_visible" ? t("inbox.continueFrom.notVisible") : t("inbox.continueFrom.failed"));
        return;
      }
      const target = data.conversation_id as string;
      if (target === conversationId) {
        if (!data.window_open) onOpenTemplatesHere();
        return;
      }
      if (!data.window_open) {
        try {
          sessionStorage.setItem(PENDING_TEMPLATE_KEY, target);
        } catch {
          // no storage: the composer still offers templates
        }
      }
      window.dispatchEvent(new CustomEvent(OPEN_CONVERSATION_EVENT, { detail: { conversationId: target } }));
    } catch {
      toast.error(t("inbox.continueFrom.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="status" className="flex flex-wrap items-center gap-2 border-t border-border bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
      <PhoneForwarded className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 text-xs">{t("inbox.continueFrom.hint")}</p>
      {usable.length > 1 && (
        <label className="sr-only" htmlFor={`continue-${conversationId}`}>
          {t("inbox.continueFrom.choose")}
        </label>
      )}
      {usable.length > 1 && (
        <select
          id={`continue-${conversationId}`}
          value={selected.channel_id}
          onChange={(e) => setChoice(e.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
        >
          {usable.map((o) => (
            <option key={o.channel_id} value={o.channel_id}>
              {label(o)}
            </option>
          ))}
        </select>
      )}
      <Button type="button" size="sm" onClick={go} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
        {selected.conversation_id
          ? t("inbox.continueFrom.goTo", { number: label(selected) })
          : t("inbox.continueFrom.button", { number: label(selected) })}
      </Button>
    </div>
  );
}
