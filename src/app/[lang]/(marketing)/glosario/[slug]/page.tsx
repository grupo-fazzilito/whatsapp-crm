import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { CATEGORY_LABEL, DOCS_UI, GLOSSARY, GLOSSARY_BASE, HELP_BASE, glossaryTerm, helpArticle } from '@/lib/marketing/docs';

type Props = { params: Promise<{ lang: string; slug: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => GLOSSARY.map((g) => ({ lang, slug: g.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const g = glossaryTerm(slug);
  if (!isLocale(lang) || !g) return {};
  const path = `${GLOSSARY_BASE}/${g.slug}`;
  const title = `${g.text[lang].term} · ${DOCS_UI[lang].glossary} Whasalia`;
  const url = localizedPath(lang, path);
  return {
    title: { absolute: title },
    description: g.text[lang].short,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: { title, description: g.text[lang].short, url, locale: lang === 'es' ? 'es_PE' : 'en_US' },
  };
}

/** One glossary term: definition, how it works in Whasalia, related terms and guide. */
export default async function GlossaryTermPage({ params }: Props) {
  const { lang, slug } = await params;
  const g = glossaryTerm(slug);
  if (!isLocale(lang) || !g) notFound();
  const ui = DOCS_UI[lang];
  const lp = (p: string) => localizedPath(lang, p);
  const text = g.text[lang];
  const related = g.related.map((s) => glossaryTerm(s)).filter((x): x is NonNullable<typeof x> => !!x);
  const guide = helpArticle(g.help);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      name: text.term,
      description: text.short,
      url: `${SITE}${lp(`${GLOSSARY_BASE}/${g.slug}`)}`,
      inDefinedTermSet: `${SITE}${lp(GLOSSARY_BASE)}`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Whasalia', item: `${SITE}${lp('')}` },
        { '@type': 'ListItem', position: 2, name: ui.glossary, item: `${SITE}${lp(GLOSSARY_BASE)}` },
        { '@type': 'ListItem', position: 3, name: text.term, item: `${SITE}${lp(`${GLOSSARY_BASE}/${g.slug}`)}` },
      ],
    },
  ];

  return (
    <article className="mx-auto w-full max-w-3xl space-y-10 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="breadcrumb">
        <Link href={lp(GLOSSARY_BASE)} className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500">
          <ArrowLeft className="size-4" aria-hidden /> {ui.glossary}
        </Link>
      </nav>

      <header className="space-y-4">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
          {CATEGORY_LABEL[lang][g.category]}
        </span>
        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{text.term}</h1>
        <p className="text-lg leading-relaxed text-[var(--m-text-secondary)]">{text.short}</p>
      </header>

      <div className="space-y-4 text-base leading-relaxed text-[var(--m-text-secondary)]">
        {text.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      {guide && (
        <Link
          href={lp(`${HELP_BASE}/${guide.slug}`)}
          className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 transition-colors hover:border-emerald-500/60"
        >
          <BookOpen className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-hidden />
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wide text-emerald-500">{ui.howTo}</span>
            <span className="mt-1 block font-semibold text-[var(--m-text-heading)]">{guide.text[lang].title}</span>
          </span>
        </Link>
      )}

      {related.length > 0 && (
        <section aria-labelledby="rel" className="space-y-4">
          <h2 id="rel" className="text-xl font-bold text-[var(--m-text-heading)]">
            {ui.related}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={lp(`${GLOSSARY_BASE}/${r.slug}`)}
                  className="block h-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-4 transition-colors hover:border-emerald-500/40"
                >
                  <span className="block text-sm font-semibold text-[var(--m-text-heading)]">{r.text[lang].term}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--m-text-tertiary)]">{r.text[lang].short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--m-border-primary)] pt-8">
        <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
          {ui.cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
        <span className="text-xs text-[var(--m-text-muted)]">{ui.ctaNote}</span>
      </div>
    </article>
  );
}
