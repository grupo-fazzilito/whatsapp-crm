"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { useWorkspace } from "@/hooks/use-workspace";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_REASONS, MAX_REASON_LENGTH } from "@/lib/inbox/close-reasons";

// Close reasons: picked when resolving a conversation, managed by admins in
// Settings → Teams, counted in Reportes. Server: /api/inbox/close-reasons.

const cache = new Map<string, Promise<string[]>>();

function fetchReasons(wsId: string): Promise<string[]> {
  let p = cache.get(wsId);
  if (!p) {
    p = fetch("/api/inbox/close-reasons", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { reasons?: string[] } | null) => d?.reasons ?? [])
      .catch(() => []);
    cache.set(wsId, p);
    setTimeout(() => cache.delete(wsId), 60_000);
  }
  return p;
}

/** The business's close reasons (empty while loading). */
export function useCloseReasons(): string[] {
  const { workspace } = useWorkspace();
  const wsId = workspace?.id;
  const [state, setState] = useState<{ ws: string; reasons: string[] } | null>(null);
  useEffect(() => {
    if (!wsId) return;
    let alive = true;
    void fetchReasons(wsId).then((reasons) => alive && setState({ ws: wsId, reasons }));
    return () => {
      alive = false;
    };
  }, [wsId]);
  return state && state.ws === wsId ? state.reasons : [];
}

/** "Resolver" button: pick why (or resolve without a reason). */
export function ResolveMenu({ onResolve }: { onResolve: (reason: string | null) => Promise<void> | void }) {
  const { t } = useI18n();
  const reasons = useCloseReasons();
  const [open, setOpen] = useState(false);
  const pick = (reason: string | null) => {
    setOpen(false);
    void onResolve(reason);
  };
  const itemClass = "w-full rounded-md px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-700";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{t("inboxpro.header.resolve")}</span>
        <span className="sr-only sm:hidden">{t("inboxpro.header.resolve")}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 border-slate-700 bg-slate-800 p-2">
        <p className="px-2 pb-1 text-xs font-medium text-slate-400">{t("inboxpro.closeReasons.pick")}</p>
        {reasons.map((r) => (
          <button key={r} type="button" className={itemClass} onClick={() => pick(r)}>
            {r}
          </button>
        ))}
        <button type="button" className={`${itemClass} mt-1 border-t border-slate-700 pt-2 text-slate-400`} onClick={() => pick(null)}>
          {t("inboxpro.closeReasons.none")}
        </button>
      </PopoverContent>
    </Popover>
  );
}

/** Settings card: the business's list of close reasons (admins edit). */
export function CloseReasonsEditor({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const loaded = useCloseReasons();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [adding, setAdding] = useState("");
  const [saving, setSaving] = useState(false);
  const list = draft ?? loaded;

  const save = async (next: string[]) => {
    const before = list;
    setDraft(next);
    setSaving(true);
    try {
      const res = await fetch("/api/inbox/close-reasons", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reasons: next }),
      });
      const data = (await res.json().catch(() => null)) as { reasons?: string[] } | null;
      if (!res.ok || !data?.reasons) throw new Error();
      setDraft(data.reasons);
      if (workspace?.id) cache.delete(workspace.id);
      toast.success(t("inboxpro.closeReasons.saved"));
    } catch {
      setDraft(before);
      toast.error(t("inboxpro.closeReasons.failed"));
    } finally {
      setSaving(false);
    }
  };

  const add = () => {
    const r = adding.trim();
    if (!r || list.some((x) => x.toLocaleLowerCase() === r.toLocaleLowerCase())) return;
    setAdding("");
    void save([...list, r]);
  };

  return (
    <div className="grid gap-3">
      <ul className="flex flex-wrap gap-2" aria-label={t("inboxpro.closeReasons.title")}>
        {list.map((r) => (
          <li key={r} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-3 py-1 text-sm">
            {r}
            {canEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(list.filter((x) => x !== r))}
                aria-label={t("inboxpro.closeReasons.remove", { reason: r })}
                className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </li>
        ))}
        {!list.length && <li className="text-sm text-muted-foreground">{t("inboxpro.closeReasons.emptyList")}</li>}
      </ul>
      {canEdit && list.length < MAX_REASONS && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input
            value={adding}
            maxLength={MAX_REASON_LENGTH}
            onChange={(e) => setAdding(e.target.value)}
            placeholder={t("inboxpro.closeReasons.placeholder")}
            aria-label={t("inboxpro.closeReasons.placeholder")}
          />
          <Button type="submit" variant="outline" disabled={saving || !adding.trim()}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            {t("inboxpro.closeReasons.add")}
          </Button>
        </form>
      )}
    </div>
  );
}
