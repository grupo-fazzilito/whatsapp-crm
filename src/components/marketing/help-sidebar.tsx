'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronDown, Search, Tag, X } from 'lucide-react';
import {
  prepare,
  searchDocs,
  type SearchDoc,
} from '@/lib/marketing/docs/search';

export interface HelpNavGroup {
  label: string;
  items: { url: string; title: string }[];
}

export interface HelpSidebarLabels {
  nav: string;
  search: string;
  clear: string;
  noResults: string;
  kindTerm: string;
  kindArticle: string;
  glossary: string;
  glossaryUrl: string;
}

/**
 * Help center sidebar: a search over every article and glossary term, and
 * the articles by category with the open one marked. Sticky on desktop; on
 * mobile it folds into a button above the article.
 */
export function HelpSidebar({
  groups,
  currentUrl,
  docs,
  labels,
}: {
  groups: HelpNavGroup[];
  currentUrl: string;
  docs: SearchDoc[];
  labels: HelpSidebarLabels;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const index = useMemo(() => prepare(docs), [docs]);
  const hits = useMemo(
    () => searchDocs(index, deferred, 15),
    [index, deferred]
  );
  const searching = deferred.trim().length >= 2;

  const link = (url: string, title: string) => {
    const current = url === currentUrl;
    return (
      <Link
        href={url}
        aria-current={current ? 'page' : undefined}
        onClick={() => setOpen(false)}
        className={`block border-l-2 py-1.5 pr-2 pl-3 text-sm leading-snug transition-colors ${
          current
            ? 'border-emerald-500 bg-emerald-500/10 font-semibold text-emerald-500'
            : 'border-[var(--m-border-primary)] text-[var(--m-text-secondary)] hover:border-emerald-500/50 hover:text-[var(--m-text-heading)]'
        }`}
      >
        {title}
      </Link>
    );
  };

  return (
    <aside
      aria-label={labels.nav}
      className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="help-nav"
        className="flex w-full items-center justify-between rounded-xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] px-4 py-3 text-sm font-semibold text-[var(--m-text-heading)] lg:hidden"
      >
        {labels.nav}
        <ChevronDown
          className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      <div
        id="help-nav"
        className={`${open ? 'block' : 'hidden'} mt-3 space-y-6 lg:mt-0 lg:block`}
      >
        <div role="search" className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--m-text-muted)]"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
            placeholder={labels.search}
            aria-label={labels.search}
            autoComplete="off"
            className="h-10 w-full rounded-lg border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] pr-9 pl-9 text-sm text-[var(--m-text-heading)] outline-none placeholder:text-[var(--m-text-muted)] focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={labels.clear}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-[var(--m-text-muted)] hover:text-[var(--m-text-heading)]"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>

        {searching ? (
          hits.length ? (
            <ul className="space-y-1" aria-live="polite">
              {hits.map(({ doc }) => {
                const Icon = doc.kind === 'term' ? Tag : BookOpen;
                return (
                  <li key={doc.url}>
                    <Link
                      href={doc.url}
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm text-[var(--m-text-secondary)] hover:bg-emerald-500/10 hover:text-[var(--m-text-heading)]"
                    >
                      <Icon
                        className="mt-0.5 size-3.5 shrink-0 text-emerald-500"
                        aria-label={
                          doc.kind === 'term'
                            ? labels.kindTerm
                            : labels.kindArticle
                        }
                      />
                      <span>{doc.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p
              className="text-sm text-[var(--m-text-tertiary)]"
              aria-live="polite"
            >
              {labels.noResults}
            </p>
          )
        ) : (
          <nav aria-label={labels.nav} className="space-y-5">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[var(--m-text-muted)] uppercase">
                  {g.label}
                </p>
                <ul>
                  {g.items.map((it) => (
                    <li key={it.url}>{link(it.url, it.title)}</li>
                  ))}
                </ul>
              </div>
            ))}
            <Link
              href={labels.glossaryUrl}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-500 hover:underline"
            >
              <Tag className="size-3.5" aria-hidden /> {labels.glossary}
            </Link>
          </nav>
        )}
      </div>
    </aside>
  );
}
