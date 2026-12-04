import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { ALT_UI, ALTERNATIVES_BASE, COMPETITORS } from '@/lib/marketing/alternatives';

type Props = { params: Promise<{ lang: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const ui = ALT_UI[lang];
  const url = localizedPath(lang, ALTERNATIVES_BASE);
  return {
    title: { absolute: ui.hubTitle },
    description: ui.hubMeta,
    alternates: { canonical: url, languages: languageAlternates(ALTERNATIVES_BASE) },
    openGraph: { title: ui.hubTitle, description: ui.hubMeta, url, locale: lang === 'es' ? 'es_PE' : 'en_US' },
  };
}

/** Every comparison page (Whasalia vs X), linked from the footer. */
export default async function AlternativesPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ui = ALT_UI[lang];
  const lp = (p: string) => localizedPath(lang, p);
  const list = [...COMPETITORS].sort((a, b) => a.name.localeCompare(b.name, lang));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: ui.hubH1,
    url: `${SITE}${lp(ALTERNATIVES_BASE)}`,
    itemListElement: list.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: ui.h1(c.name),
      url: `${SITE}${lp(`${ALTERNATIVES_BASE}/${c.slug}`)}`,
    })),
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <header className="max-w-3xl space-y-4">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
          {ui.eyebrow}
        </span>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{ui.hubH1}</h1>
        <h2 className="text-lg leading-snug font-semibold text-[var(--m-text-secondary)]">{ui.h2}</h2>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">{ui.hubIntro}</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <li key={c.slug}>
            <Link
              href={lp(`${ALTERNATIVES_BASE}/${c.slug}`)}
              className="flex h-full flex-col gap-2 rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 transition-colors hover:border-emerald-500/40"
            >
              <span className="text-base font-semibold text-[var(--m-text-heading)]">{ui.h1(c.name)}</span>
              <span className="text-xs leading-relaxed text-[var(--m-text-tertiary)]">{ui.hubCardDesc(c.name)}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-emerald-500">
                {ui.viewComparison} <ArrowRight className="size-3.5" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
          {ui.cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
        <span className="text-xs text-[var(--m-text-muted)]">{ui.ctaNote}</span>
      </div>
    </div>
  );
}
