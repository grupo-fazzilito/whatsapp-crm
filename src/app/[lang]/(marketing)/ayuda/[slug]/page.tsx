import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import {
  CATEGORY_LABEL,
  DOCS_UI,
  DOC_CATEGORIES,
  GLOSSARY_BASE,
  HELP_ARTICLES,
  HELP_BASE,
  glossaryTerm,
  helpArticle,
  orderedHelp,
  searchIndex,
} from '@/lib/marketing/docs';
import { HelpSidebar } from '@/components/marketing/help-sidebar';

type Props = { params: Promise<{ lang: string; slug: string }> };

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com'
).replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.flatMap((lang) =>
    HELP_ARTICLES.map((a) => ({ lang, slug: a.slug }))
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const a = helpArticle(slug);
  if (!isLocale(lang) || !a) return {};
  const path = `${HELP_BASE}/${a.slug}`;
  const title = `${a.text[lang].title} · ${DOCS_UI[lang].help} Whasalia`;
  const url = localizedPath(lang, path);
  return {
    title: { absolute: title },
    description: a.text[lang].summary,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      title,
      description: a.text[lang].summary,
      url,
      locale: lang === 'es' ? 'es_PE' : 'en_US',
    },
  };
}

/** One help article: sections with paragraphs, steps and bullets, plus its terms. */
export default async function HelpArticlePage({ params }: Props) {
  const { lang, slug } = await params;
  const a = helpArticle(slug);
  if (!isLocale(lang) || !a) notFound();
  const ui = DOCS_UI[lang];
  const lp = (p: string) => localizedPath(lang, p);
  const text = a.text[lang];
  const terms = a.terms
    .map((s) => glossaryTerm(s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const related = a.related
    .map((s) => helpArticle(s))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const steps = text.sections.flatMap((s) => s.steps ?? []);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': steps.length ? 'HowTo' : 'Article',
      name: text.title,
      description: text.summary,
      url: `${SITE}${lp(`${HELP_BASE}/${a.slug}`)}`,
      ...(steps.length
        ? {
            step: steps.map((s, i) => ({
              '@type': 'HowToStep',
              position: i + 1,
              text: s,
            })),
          }
        : { headline: text.title }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Whasalia',
          item: `${SITE}${lp('')}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: ui.help,
          item: `${SITE}${lp(HELP_BASE)}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: text.title,
          item: `${SITE}${lp(`${HELP_BASE}/${a.slug}`)}`,
        },
      ],
    },
  ];

  const order = orderedHelp();
  const at = order.findIndex((x) => x.slug === a.slug);
  const prev = at > 0 ? order[at - 1] : null;
  const next = at >= 0 && at < order.length - 1 ? order[at + 1] : null;
  const groups = DOC_CATEGORIES.map((c) => ({
    label: CATEGORY_LABEL[lang][c],
    items: HELP_ARTICLES.filter((x) => x.category === c).map((x) => ({
      url: lp(`${HELP_BASE}/${x.slug}`),
      title: x.text[lang].title,
    })),
  })).filter((g) => g.items.length);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 md:px-6 md:py-16 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
      <HelpSidebar
        groups={groups}
        currentUrl={lp(`${HELP_BASE}/${a.slug}`)}
        docs={searchIndex(lang)}
        labels={{
          nav: ui.articlesNav,
          search: ui.sidebarSearch,
          clear: ui.clear,
          noResults: ui.noResults,
          kindTerm: ui.kindTerm,
          kindArticle: ui.kindArticle,
          glossary: ui.glossary,
          glossaryUrl: lp(GLOSSARY_BASE),
        }}
      />
      <article className="max-w-3xl min-w-0 space-y-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <nav aria-label="breadcrumb">
          <Link
            href={lp(HELP_BASE)}
            className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500"
          >
            <ArrowLeft className="size-4" aria-hidden /> {ui.help}
          </Link>
        </nav>

        <header className="space-y-4">
          <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
            {CATEGORY_LABEL[lang][a.category]}
          </span>
          <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">
            {text.title}
          </h1>
          <p className="text-lg leading-relaxed text-[var(--m-text-secondary)]">
            {text.summary}
          </p>
        </header>

        {text.sections.map((s) => (
          <section
            key={s.heading}
            className="space-y-4 text-base leading-relaxed text-[var(--m-text-secondary)]"
          >
            <h2 className="text-2xl font-bold text-[var(--m-text-heading)]">
              {s.heading}
            </h2>
            {s.paragraphs?.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {s.steps && (
              <ol className="space-y-3">
                {s.steps.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-500">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            )}
            {s.bullets && (
              <ul className="list-disc space-y-2 pl-5 marker:text-emerald-500">
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {terms.length > 0 && (
          <section aria-labelledby="terms" className="space-y-3">
            <h2
              id="terms"
              className="text-xl font-bold text-[var(--m-text-heading)]"
            >
              {ui.inArticle}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {terms.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={lp(`${GLOSSARY_BASE}/${g.slug}`)}
                    title={g.text[lang].short}
                    className="inline-block rounded-full border border-[var(--m-border-primary)] px-3 py-1 text-sm text-[var(--m-text-secondary)] hover:border-emerald-500/40 hover:text-emerald-500"
                  >
                    {g.text[lang].term}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {related.length > 0 && (
          <section aria-labelledby="rel" className="space-y-4">
            <h2
              id="rel"
              className="text-xl font-bold text-[var(--m-text-heading)]"
            >
              {ui.relatedHelp}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link
                    href={lp(`${HELP_BASE}/${r.slug}`)}
                    className="block h-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-4 transition-colors hover:border-emerald-500/40"
                  >
                    <span className="block text-sm font-semibold text-[var(--m-text-heading)]">
                      {r.text[lang].title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--m-text-tertiary)]">
                      {r.text[lang].summary}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(prev || next) && (
          <nav
            aria-label={ui.articlesNav}
            className="grid gap-3 sm:grid-cols-2"
          >
            {prev ? (
              <Link
                href={lp(`${HELP_BASE}/${prev.slug}`)}
                rel="prev"
                className="flex flex-col rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-4 transition-colors hover:border-emerald-500/40"
              >
                <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-[var(--m-text-muted)] uppercase">
                  <ChevronLeft className="size-3.5" aria-hidden /> {ui.prev}
                </span>
                <span className="mt-1 text-sm font-semibold text-[var(--m-text-heading)]">
                  {prev.text[lang].title}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={lp(`${HELP_BASE}/${next.slug}`)}
                rel="next"
                className="flex flex-col items-end rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-4 text-right transition-colors hover:border-emerald-500/40"
              >
                <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-[var(--m-text-muted)] uppercase">
                  {ui.next} <ChevronRight className="size-3.5" aria-hidden />
                </span>
                <span className="mt-1 text-sm font-semibold text-[var(--m-text-heading)]">
                  {next.text[lang].title}
                </span>
              </Link>
            )}
          </nav>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--m-border-primary)] pt-8">
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            {ui.cta} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <span className="text-xs text-[var(--m-text-muted)]">
            {ui.ctaNote}
          </span>
        </div>
      </article>
    </div>
  );
}
