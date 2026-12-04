"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Search, Tag, X } from "lucide-react";
import { fold, prepare, queryWords, searchDocs, type SearchDoc } from "@/lib/marketing/docs/search";

export interface DocsSearchLabels {
  searchLabel: string;
  searchPlaceholder: string;
  noResults: string;
  kindTerm: string;
  kindArticle: string;
  clear: string;
  /** "{n} resultados", already split around the number by the server. */
  resultOne: string;
  resultMany: string;
}

/** The text with the query words marked. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const folded = fold(text);
  if (folded.length !== text.length || !words.length) return <>{text}</>;
  const marks: [number, number][] = [];
  for (const w of words) for (let at = folded.indexOf(w); at !== -1; at = folded.indexOf(w, at + w.length)) marks.push([at, at + w.length]);
  marks.sort((a, b) => a[0] - b[0]);
  const out: ReactNode[] = [];
  let pos = 0;
  for (const [a, b] of marks) {
    if (a < pos) continue;
    if (a > pos) out.push(text.slice(pos, a));
    out.push(
      <mark key={a} className="rounded bg-emerald-500/20 px-0.5 text-inherit">
        {text.slice(a, b)}
      </mark>,
    );
    pos = b;
  }
  out.push(text.slice(pos));
  return <>{out}</>;
}

/**
 * Search box of the glossary and help center. While there is a query, the
 * results replace the page's list (`children`); empty, the list is back.
 */
export function DocsSearch({ docs, labels, children }: { docs: SearchDoc[]; labels: DocsSearchLabels; children: ReactNode }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const index = useMemo(() => prepare(docs), [docs]);
  const hits = useMemo(() => searchDocs(index, deferred, 30), [index, deferred]);
  const words = useMemo(() => queryWords(deferred), [deferred]);
  const active = deferred.trim().length >= 2;

  return (
    <div className="space-y-10">
      <div role="search" className="relative max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[var(--m-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          placeholder={labels.searchPlaceholder}
          aria-label={labels.searchLabel}
          autoComplete="off"
          className="h-14 w-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] pl-12 pr-12 text-base text-[var(--m-text-heading)] placeholder:text-[var(--m-text-muted)] outline-none transition-colors focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={labels.clear}
            className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--m-text-muted)] hover:text-[var(--m-text-heading)]"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {active ? (hits.length === 1 ? labels.resultOne : labels.resultMany.replace("{n}", String(hits.length))) : ""}
      </p>

      {!active ? (
        children
      ) : hits.length === 0 ? (
        <p className="text-sm text-[var(--m-text-tertiary)]">{labels.noResults}</p>
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--m-text-muted)]">
            {hits.length === 1 ? labels.resultOne : labels.resultMany.replace("{n}", String(hits.length))}
          </p>
          <ul className="space-y-3">
            {hits.map(({ doc, snippet }) => {
              const Icon = doc.kind === "term" ? Tag : BookOpen;
              return (
                <li key={doc.url}>
                  <Link
                    href={doc.url}
                    className="block rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 transition-colors hover:border-emerald-500/40"
                  >
                    <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-500">
                      <Icon className="size-3.5" aria-hidden />
                      {doc.kind === "term" ? labels.kindTerm : labels.kindArticle}
                    </span>
                    <span className="mt-1.5 block font-semibold text-[var(--m-text-heading)]">
                      <Marked text={doc.title} words={words} />
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-[var(--m-text-tertiary)]">
                      <Marked text={doc.short} words={words} />
                    </span>
                    {snippet && (
                      <span className="mt-2 block border-l-2 border-emerald-500/40 pl-3 text-sm leading-relaxed text-[var(--m-text-secondary)]">
                        <Marked text={snippet} words={words} />
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
