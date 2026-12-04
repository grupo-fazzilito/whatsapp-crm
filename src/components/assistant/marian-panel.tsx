"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, FileDown, History, Loader2, MessageSquarePlus, Send, Trash2, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/hooks/use-auth";
import { useWorkspace } from "@/hooks/use-workspace";
import { usePaidPlan } from "@/hooks/use-paid-plan";
import { hasRole } from "@/lib/workspace/constants";

// Marian's chat, in a right-hand sidebar. Every question goes to
// /api/assistant/chat with the last turns, and changes wait for «Confirmar»
// (/api/assistant/confirm). Each chat is saved (/api/assistant/chats) and kept
// 30 days after its last message: «Nueva conversación» starts a clean one so
// requests don't mix, and «Historial» reopens or deletes past ones.

export const MARIAN_AVATAR = "/images/marian.svg";

interface PendingAction {
  token: string;
  /** One line per change. */
  summary: string;
  count: number;
}

interface Line {
  role: "user" | "assistant";
  content: string;
  links?: { label: string; url: string; kind: "pdf" | "link" }[];
  pending?: PendingAction | null;
  /** Error bubble (not sent back to the model). */
  error?: "no_credits" | "rate_limited" | "ai_unavailable" | "generic";
}

interface ChatSummary {
  id: string;
  title: string;
  updated_at: string;
}

const newId = () => crypto.randomUUID();
/** What is saved: no confirmation tokens (they expire anyway). */
const toStored = (lines: Line[]) => lines.map((l) => ({ role: l.role, content: l.content, links: l.links, error: l.error }));

const ADMIN_SUGGESTIONS = ["day", "income", "orders", "leads", "pdf", "unanswered"] as const;
const AGENT_SUGGESTIONS = ["day", "chats", "tasks", "bookings"] as const;

/** **bold**, line breaks and "- " bullets: all Marian's answers need. */
function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const inline = (s: string, key: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong> : <Fragment key={`${key}-${i}`}>{part}</Fragment>,
    );
  return (
    <div className="space-y-1">
      {lines.map((l, i) => {
        const bullet = /^\s*[-•*]\s+/.test(l);
        if (!l.trim()) return <div key={i} className="h-1" />;
        return bullet ? (
          <div key={i} className="flex gap-1.5 pl-1">
            <span className="text-emerald-600 dark:text-emerald-400">•</span>
            <span>{inline(l.replace(/^\s*[-•*]\s+/, ""), String(i))}</span>
          </div>
        ) : (
          <p key={i}>{inline(l, String(i))}</p>
        );
      })}
    </div>
  );
}

export function MarianAvatar({ size = 28, className = "" }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- small static SVG
  return <img src={MARIAN_AVATAR} alt="" width={size} height={size} className={`shrink-0 rounded-full ring-2 ring-emerald-400/40 ${className}`} />;
}

export function MarianPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const { workspace, role } = useWorkspace();
  const paid = usePaidPlan();
  const storageKey = workspace ? `marian:${workspace.id}` : null;
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const admin = !!role && hasRole(role, "admin");
  const suggestions = useMemo(
    () => (admin ? ADMIN_SUGGESTIONS.map((k) => t(`assistant.suggest.admin.${k}`)) : AGENT_SUGGESTIONS.map((k) => t(`assistant.suggest.agent.${k}`))),
    [admin, t],
  );
  const firstName = (profile?.full_name || "").trim().split(/\s+/)[0] || "";

  // The open chat of this business in this browser session (restored during
  // render when the business changes: no effect round-trip).
  const [chatId, setChatId] = useState<string>("");
  const [view, setView] = useState<"chat" | "history">("chat");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  if (storageKey !== loadedKey && typeof window !== "undefined") {
    setLoadedKey(storageKey);
    let restored: { id?: string; lines?: Line[] } = {};
    try {
      const raw = storageKey ? sessionStorage.getItem(storageKey) : null;
      const parsed = raw ? JSON.parse(raw) : null;
      restored = Array.isArray(parsed) ? { lines: parsed } : (parsed ?? {});
    } catch {
      restored = {};
    }
    setChatId(restored.id || newId());
    setLines(restored.lines ?? []);
    setView("chat");
  }
  useEffect(() => {
    if (!storageKey || storageKey !== loadedKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ id: chatId, lines: lines.slice(-40) }));
    } catch {
      // storage full or blocked: the chat still works
    }
  }, [lines, chatId, storageKey, loadedKey]);

  // Save the chat in the history once Marian has answered (debounced). Only
  // after new messages: opening an old chat doesn't restart its 30 days.
  const dirty = useRef(false);
  useEffect(() => {
    if (busy || !dirty.current || !chatId || !lines.length || storageKey !== loadedKey) return;
    const timer = setTimeout(() => {
      dirty.current = false;
      void fetch(`/api/assistant/chats/${chatId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: toStored(lines) }),
      }).catch(() => null);
    }, 800);
    return () => clearTimeout(timer);
  }, [lines, busy, chatId, storageKey, loadedKey]);

  const startNewChat = () => {
    setChatId(newId());
    setLines([]);
    setInput("");
    setView("chat");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const [history, setHistory] = useState<ChatSummary[] | null>(null);
  const openHistory = async () => {
    setView("history");
    setHistory(null);
    const res = await fetch("/api/assistant/chats", { cache: "no-store" }).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { chats?: ChatSummary[] } | null) : null;
    setHistory(data?.chats ?? []);
  };
  const openChat = async (id: string) => {
    const res = await fetch(`/api/assistant/chats/${id}`, { cache: "no-store" }).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { chat?: { id: string; lines: Line[] } } | null) : null;
    if (!data?.chat) {
      setHistory((h) => (h ?? []).filter((c) => c.id !== id));
      return;
    }
    setChatId(data.chat.id);
    setLines(data.chat.lines);
    setView("chat");
  };
  const deleteChat = async (id: string) => {
    setHistory((h) => (h ?? []).filter((c) => c.id !== id));
    await fetch(`/api/assistant/chats/${id}`, { method: "DELETE" }).catch(() => null);
    if (id === chatId) {
      setChatId(newId());
      setLines([]);
    }
  };
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), [locale]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, busy]);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      dirty.current = true;
      const next: Line[] = [...lines.map((l) => (l.pending ? { ...l, pending: null } : l)), { role: "user", content: q }];
      setLines(next);
      setInput("");
      setBusy(true);
      try {
        const history = next.filter((l) => !l.error).slice(-20).map(({ role, content }) => ({ role, content }));
        const res = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, lang: locale }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const error = (["no_credits", "rate_limited", "ai_unavailable"].includes(data?.error) ? data.error : "generic") as Line["error"];
          setLines((l) => [...l, { role: "assistant", content: t(`assistant.errors.${error}`), error }]);
          return;
        }
        setLines((l) => [...l, { role: "assistant", content: data.reply || t("assistant.errors.generic"), links: data.links ?? [], pending: data.pending ?? null }]);
      } catch {
        setLines((l) => [...l, { role: "assistant", content: t("assistant.errors.generic"), error: "generic" }]);
      } finally {
        setBusy(false);
      }
    },
    [busy, lines, locale, t],
  );

  const resolvePending = async (index: number, confirm: boolean) => {
    const line = lines[index];
    if (!line?.pending || busy) return;
    dirty.current = true;
    const token = line.pending.token;
    setLines((l) => l.map((x, i) => (i === index ? { ...x, pending: null } : x)));
    if (!confirm) {
      setLines((l) => [...l, { role: "assistant", content: t("assistant.cancelled") }]);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/assistant/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, lang: locale }),
      });
      const data = await res.json().catch(() => ({}));
      let content: string;
      if (res.status === 400) content = t("assistant.errors.expired");
      else if (res.status === 403) content = t("assistant.errors.forbidden");
      else if (!res.ok || !data.ok) {
        const head = data?.done ? t("assistant.partlyDone", { done: String(data.done), total: String(data.total) }) : t("assistant.errors.generic");
        content = data?.result ? `${head}\n${data.result}` : head;
      } else content = data?.total > 1 ? t("assistant.doneMany", { n: String(data.total) }) : t("assistant.done");
      setLines((l) => [...l, { role: "assistant", content }]);
    } catch {
      setLines((l) => [...l, { role: "assistant", content: t("assistant.errors.generic"), error: "generic" }]);
    } finally {
      setBusy(false);
    }
  };

  const lastAssistant = lines.length > 0 && lines[lines.length - 1].role === "assistant" && !lines[lines.length - 1].pending;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 p-0 sm:max-w-md">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-border bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3 dark:from-emerald-950/40 dark:to-teal-950/30">
          <MarianAvatar size={40} />
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-base font-semibold">{t("assistant.name")}</SheetTitle>
            <SheetDescription className="flex items-center gap-1.5 text-xs">
              <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden /> {t("assistant.role")}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => (view === "history" ? setView("chat") : void openHistory())}
            title={t("assistant.history")}
            aria-label={t("assistant.history")}
            aria-pressed={view === "history"}
            className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
          >
            <History className="size-4" />
          </button>
          <button type="button" onClick={() => onOpenChange(false)} aria-label={t("assistant.close")} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
          {view === "history" ? (
            <button type="button" onClick={() => setView("chat")} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-3.5" aria-hidden /> {t("assistant.backToChat")}
            </button>
          ) : (
            <span className="truncate text-xs text-muted-foreground">{lines.length ? t("assistant.currentChat") : t("assistant.emptyChat")}</span>
          )}
          <button
            type="button"
            onClick={startNewChat}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300/70 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <MessageSquarePlus className="size-3.5" aria-hidden /> {t("assistant.newChat")}
          </button>
        </div>

        {view === "history" && (
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <h3 className="text-sm font-semibold">{t("assistant.historyTitle")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("assistant.historyNote")}</p>
            {history === null ? (
              <Loader2 className="mx-auto mt-6 size-5 animate-spin text-muted-foreground" aria-label={t("assistant.typing")} />
            ) : history.length === 0 ? (
              <p className="mt-6 text-center text-sm text-muted-foreground">{t("assistant.historyEmpty")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
                {history.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 px-3 py-2">
                    <button type="button" onClick={() => void openChat(c.id)} className="min-w-0 flex-1 text-left">
                      <span className={`block truncate text-sm ${c.id === chatId ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-foreground"}`}>{c.title || t("assistant.untitled")}</span>
                      <span className="block text-[11px] text-muted-foreground">{dateFmt.format(new Date(c.updated_at))}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteChat(c.id)}
                      aria-label={t("assistant.deleteChat", { title: c.title || t("assistant.untitled") })}
                      title={t("assistant.deleteChatShort")}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Conversation */}
        <div ref={scrollRef} className={`flex-1 space-y-3 overflow-y-auto px-4 py-4 ${view === "history" ? "hidden" : ""}`} aria-live="polite">
          <Bubble role="assistant">
            <p className="font-medium">{t("assistant.greeting", { name: firstName || "👋" })}</p>
            <p className="mt-1 text-muted-foreground">{t("assistant.intro")}</p>
          </Bubble>

          {lines.length === 0 && <Suggestions title={t("assistant.suggestTitle")} items={suggestions} onPick={ask} disabled={busy} />}

          {lines.map((l, i) => (
            <Bubble key={i} role={l.role} error={!!l.error}>
              <RichText text={l.content} />
              {l.error === "no_credits" && (
                <Link href="/settings?tab=billing" onClick={() => onOpenChange(false)} className="mt-2 inline-flex text-xs font-semibold text-emerald-700 underline dark:text-emerald-400">
                  {t("assistant.errors.billingLink")}
                </Link>
              )}
              {l.links?.map((link) => (
                <a key={link.url} href={link.url} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
                  {link.kind === "pdf" && <FileDown className="size-3.5" aria-hidden />} {link.label}
                </a>
              ))}
              {l.pending && (
                <div className="mt-2 rounded-lg border border-emerald-300/60 bg-white/70 p-2.5 text-xs dark:border-emerald-700/50 dark:bg-slate-900/50">
                  <p className="font-medium whitespace-pre-line text-foreground">{l.pending.summary}</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={busy} onClick={() => resolvePending(i, true)} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                      <Check className="size-3.5" aria-hidden /> {t("assistant.confirm")}
                    </button>
                    <button type="button" disabled={busy} onClick={() => resolvePending(i, false)} className="rounded-md border border-border px-3 py-1.5 font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50">
                      {t("assistant.cancel")}
                    </button>
                  </div>
                </div>
              )}
            </Bubble>
          ))}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <MarianAvatar size={22} />
              <span className="inline-flex gap-1" aria-label={t("assistant.typing")}>
                <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.2s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.1s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-emerald-500" />
              </span>
            </div>
          )}

          {lastAssistant && !busy && <Suggestions items={suggestions.slice(0, 3)} onPick={ask} disabled={busy} compact />}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
          className={`border-t border-border p-3 ${view === "history" ? "hidden" : ""}`}
        >
          <div className="flex items-end gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-emerald-500/40">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask(input);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder={t("assistant.placeholder")}
              className="max-h-32 min-h-[1.5rem] flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label={t("assistant.send")} className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-500 disabled:opacity-40">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </button>
          </div>
          {/* Only the free plan pays per question; with a paid plan there is nothing to say. */}
          {paid === false && <p className="mt-1.5 text-center text-[10px] text-muted-foreground">{t("assistant.freeNote")}</p>}
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Bubble({ role, error, children }: { role: "user" | "assistant"; error?: boolean; children: React.ReactNode }) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-3.5 py-2 text-sm text-white">{children}</div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2">
      <MarianAvatar size={26} className="mt-0.5" />
      <div className={`max-w-[85%] rounded-2xl rounded-tl-md px-3.5 py-2 text-sm ${error ? "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100" : "bg-muted text-foreground"}`}>{children}</div>
    </div>
  );
}

function Suggestions({ title, items, onPick, disabled, compact }: { title?: string; items: string[]; onPick: (q: string) => void; disabled: boolean; compact?: boolean }) {
  return (
    <div className={compact ? "pl-8" : "pl-8"}>
      {title && <p className="mb-1.5 text-xs font-medium text-muted-foreground">{title}</p>}
      <div className="flex flex-wrap gap-1.5">
        {items.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled}
            onClick={() => onPick(q)}
            className="rounded-full border border-emerald-300/70 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
