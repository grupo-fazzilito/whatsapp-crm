import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import {
  CATEGORY_LABEL,
  DOCS_UI,
  searchIndex,
  DOC_CATEGORIES,
  GLOSSARY_BASE,
  HELP_ARTICLES,
  HELP_BASE,
} from '@/lib/marketing/docs';
import { DocsSearch } from '@/components/marketing/docs-search';

type Props = { params: Promise<{ lang: string }> };

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const ui = DOCS_UI[lang];
  const url = localizedPath(lang, HELP_BASE);
  return {
    title: { absolute: ui.helpTitle },
    description: ui.helpMeta,
    alternates: { canonical: url, languages: languageAlternates(HELP_BASE) },
    openGraph: {
      title: ui.helpTitle,
      description: ui.helpMeta,
      url,
      locale: lang === 'es' ? 'es_PE' : 'en_US',
    },
  };
}

/** Help center home: the articles, grouped by category. */
export default async function HelpCenterPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ui = DOCS_UI[lang];
  const lp = (p: string) => localizedPath(lang, p);
  const searchLabels = {
    searchLabel: ui.searchLabel,
    searchPlaceholder: ui.searchPlaceholder,
    noResults: ui.noResults,
    kindTerm: ui.kindTerm,
    kindArticle: ui.kindArticle,
    clear: ui.clear,
    resultOne: ui.results(1),
    resultMany: ui.results(2).replace('2', '{n}'),
  };
  const categories = DOC_CATEGORIES.map((c) => ({
    c,
    list: HELP_ARTICLES.filter((a) => a.category === c),
  })).filter((x) => x.list.length);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-16 md:px-6 md:py-20">
      <header className="max-w-3xl space-y-4">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
          {ui.help} · {ui.articles(HELP_ARTICLES.length)}
        </span>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">
          {ui.helpTitle}
        </h1>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">
          {ui.helpIntro}
        </p>
        <p className="text-sm">
          <Link
            href={lp(GLOSSARY_BASE)}
            className="font-semibold text-emerald-500 hover:underline"
          >
            {ui.glossary} →
          </Link>
        </p>
      </header>

      <DocsSearch docs={searchIndex(lang)} labels={searchLabels}>
        <div className="space-y-10">
          {categories.map(({ c, list }) => (
            <section key={c} aria-labelledby={`cat-${c}`} className="space-y-4">
              <h2
                id={`cat-${c}`}
                className="text-2xl font-bold text-[var(--m-text-heading)]"
              >
                {CATEGORY_LABEL[lang][c]}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {list.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={lp(`${HELP_BASE}/${a.slug}`)}
                      className="block h-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 transition-colors hover:border-emerald-500/40"
                    >
                      <span className="block font-semibold text-[var(--m-text-heading)]">
                        {a.text[lang].title}
                      </span>
                      <span className="mt-2 block text-sm leading-relaxed text-[var(--m-text-tertiary)]">
                        {a.text[lang].summary}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DocsSearch>
    </div>
  );
}
