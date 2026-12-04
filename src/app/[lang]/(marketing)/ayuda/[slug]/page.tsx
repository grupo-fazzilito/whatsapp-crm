import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { CATEGORY_LABEL, DOCS_UI, GLOSSARY_BASE, HELP_ARTICLES, HELP_BASE, glossaryTerm, helpArticle } from '@/lib/marketing/docs';

type Props = { params: Promise<{ lang: string; slug: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => HELP_ARTICLES.map((a) => ({ lang, slug: a.slug })));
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
    openGraph: { title, description: a.text[lang].summary, url, locale: lang === 'es' ? 'es_PE' : 'en_US' },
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
  const terms = a.terms.map((s) => glossaryTerm(s)).filter((x): x is NonNullable<typeof x> => !!x);
  const related = a.related.map((s) => helpArticle(s)).filter((x): x is NonNullable<typeof x> => !!x);
  const steps = text.sections.flatMap((s) => s.steps ?? []);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': steps.length ? 'HowTo' : 'Article',
      name: text.title,
      description: text.summary,
      url: `${SITE}${lp(`${HELP_BASE}/${a.slug}`)}`,
      ...(steps.length ? { step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })) } : { headline: text.title }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Whasalia', item: `${SITE}${lp('')}` },
        { '@type': 'ListItem', position: 2, name: ui.help, item: `${SITE}${lp(HELP_BASE)}` },
        { '@type': 'ListItem', position: 3, name: text.title, item: `${SITE}${lp(`${HELP_BASE}/${a.slug}`)}` },
      ],
    },
  ];

  return (
    <article className="mx-auto w-full max-w-3xl space-y-10 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="breadcrumb">
        <Link href={lp(HELP_BASE)} className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500">
          <ArrowLeft className="size-4" aria-hidden /> {ui.help}
        </Link>
      </nav>

      <header className="space-y-4">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
          {CATEGORY_LABEL[lang][a.category]}
        </span>
        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{text.title}</h1>
        <p className="text-lg leading-relaxed text-[var(--m-text-secondary)]">{text.summary}</p>
      </header>

      {text.sections.map((s) => (
        <section key={s.heading} className="space-y-4 text-base leading-relaxed text-[var(--m-text-secondary)]">
          <h2 className="text-2xl font-bold text-[var(--m-text-heading)]">{s.heading}</h2>
          {s.paragraphs?.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {s.steps && (
            <ol className="space-y-3">
              {s.steps.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-500">{i + 1}</span>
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
          <h2 id="terms" className="text-xl font-bold text-[var(--m-text-heading)]">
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
          <h2 id="rel" className="text-xl font-bold text-[var(--m-text-heading)]">
            {ui.relatedHelp}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={lp(`${HELP_BASE}/${r.slug}`)}
                  className="block h-full rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-4 transition-colors hover:border-emerald-500/40"
                >
                  <span className="block text-sm font-semibold text-[var(--m-text-heading)]">{r.text[lang].title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--m-text-tertiary)]">{r.text[lang].summary}</span>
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
