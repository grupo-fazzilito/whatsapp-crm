import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import {
  CATEGORY_LABEL,
  DOCS_UI,
  searchIndex,
  GLOSSARY,
  GLOSSARY_BASE,
  HELP_BASE,
  initialOf,
  sortedGlossary,
} from '@/lib/marketing/docs';
import { DocsSearch } from '@/components/marketing/docs-search';

type Props = { params: Promise<{ lang: string }> };

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com'
).replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const ui = DOCS_UI[lang];
  const url = localizedPath(lang, GLOSSARY_BASE);
  return {
    title: { absolute: ui.glossaryTitle },
    description: ui.glossaryMeta,
    alternates: {
      canonical: url,
      languages: languageAlternates(GLOSSARY_BASE),
    },
    openGraph: {
      title: ui.glossaryTitle,
      description: ui.glossaryMeta,
      url,
      locale: lang === 'es' ? 'es_PE' : 'en_US',
    },
  };
}

/** A–Z list of every term, each linking to its own page. */
export default async function GlossaryPage({ params }: Props) {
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
  const terms = sortedGlossary(lang);
  const groups = new Map<string, typeof terms>();
  for (const g of terms) {
    const letter = initialOf(g.text[lang].term);
    groups.set(letter, [...(groups.get(letter) ?? []), g]);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: ui.glossary,
    url: `${SITE}${lp(GLOSSARY_BASE)}`,
    hasDefinedTerm: GLOSSARY.map((g) => ({
      '@type': 'DefinedTerm',
      name: g.text[lang].term,
      description: g.text[lang].short,
      url: `${SITE}${lp(`${GLOSSARY_BASE}/${g.slug}`)}`,
    })),
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-16 md:px-6 md:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <header className="max-w-3xl space-y-4">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
          {ui.glossary} · {ui.terms(terms.length)}
        </span>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">
          {ui.glossaryTitle}
        </h1>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">
          {ui.glossaryIntro}
        </p>
        <p className="text-sm">
          <Link
            href={lp(HELP_BASE)}
            className="font-semibold text-emerald-500 hover:underline"
          >
            {ui.help} →
          </Link>
        </p>
      </header>

      <DocsSearch docs={searchIndex(lang)} labels={searchLabels}>
        <div className="space-y-12">
          <nav aria-label={ui.glossary} className="flex flex-wrap gap-1.5">
            {[...groups.keys()].map((letter) => (
              <a
                key={letter}
                href={`#letra-${letter}`}
                className="flex size-9 items-center justify-center rounded-lg border border-[var(--m-border-primary)] text-sm font-semibold text-[var(--m-text-secondary)] hover:border-emerald-500/40 hover:text-emerald-500"
              >
                {letter}
              </a>
            ))}
          </nav>

          <div className="space-y-10">
            {[...groups.entries()].map(([letter, list]) => (
              <section
                key={letter}
                id={`letra-${letter}`}
                aria-labelledby={`h-${letter}`}
                className="scroll-mt-24 space-y-4"
              >
                <h2
                  id={`h-${letter}`}
                  className="text-2xl font-bold text-[var(--m-text-heading)]"
                >
                  {letter}
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {list.map((g) => (
                    <li key={g.slug}>
                      <Link
                        href={lp(`${GLOSSARY_BASE}/${g.slug}`)}
                        className="block h-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 transition-colors hover:border-emerald-500/40"
                      >
                        <span className="block font-semibold text-[var(--m-text-heading)]">
                          {g.text[lang].term}
                        </span>
                        <span className="mt-1 block text-[11px] font-medium tracking-wide text-emerald-500 uppercase">
                          {CATEGORY_LABEL[lang][g.category]}
                        </span>
                        <span className="mt-2 block text-sm leading-relaxed text-[var(--m-text-tertiary)]">
                          {g.text[lang].short}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </DocsSearch>
    </div>
  );
}
