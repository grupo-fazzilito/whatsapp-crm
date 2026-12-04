"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { useI18n } from "@/i18n/client";

// Search inside the open conversation. Matches are found in the rendered
// thread (messages, notes, captions, file names) and painted with the CSS
// Custom Highlight API, so the bubbles themselves don't change. Accents and
// case are ignored: "credito" finds "Crédito". Enter / ↓ = older match,
// Shift+Enter / ↑ = newer, Esc closes.

const ALL = "thread-search";
const CURRENT = "thread-search-current";

/** One char → its lowercase base letter (same length, so indexes map 1:1). */
function foldChar(ch: string): string {
  const base = ch.normalize("NFD")[0] ?? ch;
  const lower = base.toLowerCase();
  return lower.length === 1 ? lower : ch;
}
/** Folds per UTF-16 unit, so the result has the same length as `text`. */
export function foldText(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) out += foldChar(text[i]);
  return out;
}

/** Ranges of `query` (folded) in the text under `root`, in document order. */
export function findRanges(root: HTMLElement, query: string): Range[] {
  const q = foldText(query.trim());
  if (!q) return [];
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    if (text.length < q.length) continue;
    const folded = foldText(text);
    for (let at = folded.indexOf(q); at !== -1; at = folded.indexOf(q, at + q.length)) {
      const r = document.createRange();
      r.setStart(node, at);
      r.setEnd(node, at + q.length);
      ranges.push(r);
    }
  }
  return ranges;
}

type Highlights = { set(name: string, h: unknown): void; delete(name: string): void };
function highlights(): { reg: Highlights; make: (ranges: Range[]) => unknown } | null {
  const css = (globalThis as { CSS?: { highlights?: Highlights } }).CSS;
  const H = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!css?.highlights || !H) return null;
  return { reg: css.highlights, make: (ranges) => new H(...ranges) };
}

function clearHighlights() {
  const h = highlights();
  h?.reg.delete(ALL);
  h?.reg.delete(CURRENT);
}

export function ThreadSearch({
  containerRef,
  onClose,
  refreshKey,
}: {
  /** The scrolling element that holds the timeline. */
  containerRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  /** Changes when the timeline does (new messages): matches are found again. */
  refreshKey: number;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(-1);
  const ranges = useRef<Range[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    return clearHighlights;
  }, []);

  // Find the matches once the timeline is painted; start at the newest one.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const root = containerRef.current;
      const found = root && query.trim().length >= 2 ? findRanges(root, query) : [];
      ranges.current = found;
      const h = highlights();
      if (h) {
        if (found.length) h.reg.set(ALL, h.make(found));
        else clearHighlights();
      }
      setCount(found.length);
      setIndex(found.length ? found.length - 1 : -1);
    });
    return () => cancelAnimationFrame(frame);
  }, [query, refreshKey, containerRef]);

  // Paint and scroll to the current match.
  useEffect(() => {
    const h = highlights();
    const r = ranges.current[index];
    if (!r) {
      h?.reg.delete(CURRENT);
      return;
    }
    if (h) h.reg.set(CURRENT, h.make([r]));
    const box = containerRef.current;
    if (!box) return;
    const rect = r.getBoundingClientRect();
    const outer = box.getBoundingClientRect();
    box.scrollTo({ top: box.scrollTop + rect.top - outer.top - outer.height / 2, behavior: "smooth" });
  }, [index, count, containerRef]);

  const step = (dir: 1 | -1) => {
    if (!count) return;
    setIndex((i) => (i + dir + count) % count);
  };

  return (
    <div role="search" className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2">
      <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "Enter") {
            e.preventDefault();
            step(e.shiftKey ? 1 : -1);
          }
        }}
        placeholder={t("inboxpro.search.placeholder")}
        aria-label={t("inboxpro.search.label")}
        className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-500 outline-none"
      />
      <span className="shrink-0 text-xs tabular-nums text-slate-400" aria-live="polite">
        {query.trim().length >= 2 ? (count ? t("inboxpro.search.count", { n: String(count - index), total: String(count) }) : t("inboxpro.search.none")) : ""}
      </span>
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={!count}
        aria-label={t("inboxpro.search.older")}
        title={t("inboxpro.search.older")}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
      >
        <ChevronUp className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={!count}
        aria-label={t("inboxpro.search.newer")}
        title={t("inboxpro.search.newer")}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("inboxpro.search.close")}
        title={t("inboxpro.search.close")}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
