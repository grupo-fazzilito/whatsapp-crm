import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, CircleDollarSign, Minus, X } from 'lucide-react';
import { LOCALES, isLocale, type AppLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import {
  ALT_UI,
  ALTERNATIVES_BASE,
  CELL_LABEL,
  COMPETITORS,
  FEATURE_KEYS,
  FEATURE_LABEL,
  WHASALIA,
  competitor,
  formatCheckedAt,
  type Cell,
} from '@/lib/marketing/alternatives';

type Props = { params: Promise<{ lang: string; slug: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => COMPETITORS.map((c) => ({ lang, slug: c.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const c = competitor(slug);
  if (!isLocale(lang) || !c) return {};
  const ui = ALT_UI[lang];
  const path = `${ALTERNATIVES_BASE}/${c.slug}`;
  const url = localizedPath(lang, path);
  const title = ui.metaTitle(c.name);
  const description = ui.metaDesc(c.name);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: { title, description, url, locale: lang === 'es' ? 'es_PE' : 'en_US', alternateLocale: lang === 'es' ? 'en_US' : 'es_PE' },
    twitter: { title, description },
  };
}

const CELL_STYLE = {
  yes: { Icon: Check, cls: 'text-emerald-500' },
  paid: { Icon: CircleDollarSign, cls: 'text-amber-500' },
  partial: { Icon: Minus, cls: 'text-amber-500' },
  no: { Icon: X, cls: 'text-rose-500' },
  unknown: { Icon: Minus, cls: 'text-[var(--m-text-muted)]' },
} as const;

function CellView({ cell, lang }: { cell: Cell | undefined; lang: AppLocale }) {
  const c = cell ?? { v: 'unknown' as const };
  const { Icon, cls } = CELL_STYLE[c.v];
  return (
    <span className="flex items-start gap-2">
      <Icon className={`mt-0.5 size-4 shrink-0 ${cls}`} aria-hidden />
      <span>
        <span className={c.v === 'unknown' ? 'text-[var(--m-text-muted)]' : 'text-[var(--m-text-heading)]'}>{CELL_LABEL[c.v][lang]}</span>
        {c.note && <span className="block text-xs text-[var(--m-text-tertiary)]">{c.note[lang]}</span>}
      </span>
    </span>
  );
}

/** Whasalia vs one competitor: H1 «Alternativa a X», feature table, pricing, reasons, FAQ. */
export default async function AlternativePage({ params }: Props) {
  const { lang, slug } = await params;
  const c = competitor(slug);
  if (!isLocale(lang) || !c) notFound();
  const ui = ALT_UI[lang];
  const lp = (p: string) => localizedPath(lang, p);
  const faqs = ui.faq(c.name);
  const checked = formatCheckedAt(lang);
  const others = COMPETITORS.filter((o) => o.slug !== c.slug).slice(0, 6);
  const path = `${ALTERNATIVES_BASE}/${c.slug}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Whasalia', item: `${SITE}${lp('')}` },
        { '@type': 'ListItem', position: 2, name: ui.hubH1, item: `${SITE}${lp(ALTERNATIVES_BASE)}` },
        { '@type': 'ListItem', position: 3, name: ui.h1(c.name), item: `${SITE}${lp(path)}` },
      ],
    },
  ];

  const card = 'rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5';

  return (
    <div className="mx-auto w-full max-w-5xl space-y-14 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav aria-label={ui.breadcrumb}>
        <Link href={lp(ALTERNATIVES_BASE)} className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500">
          <ArrowLeft className="size-4" aria-hidden /> {ui.back}
        </Link>
      </nav>

      <header className="max-w-3xl space-y-5">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
          {ui.versus(c.name)}
        </span>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{ui.h1(c.name)}</h1>
        <h2 className="text-lg leading-snug font-semibold text-[var(--m-text-secondary)]">{ui.h2}</h2>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">{c.positioning[lang]}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
            {ui.cta} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <span className="text-xs text-[var(--m-text-muted)]">{ui.ctaNote}</span>
        </div>
      </header>

      <section aria-labelledby="alt-table" className="space-y-4">
        <h2 id="alt-table" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.tableTitle(c.name)}</h2>
        <div className="overflow-x-auto rounded-2xl border border-[var(--m-border-primary)]">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="bg-[var(--m-bg-card)] text-[var(--m-text-heading)]">
              <tr>
                <th scope="col" className="w-2/5 px-4 py-3 font-semibold">{ui.feature}</th>
                <th scope="col" className="px-4 py-3 font-semibold text-emerald-500">Whasalia</th>
                <th scope="col" className="px-4 py-3 font-semibold">{c.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--m-border-primary)]">
              {FEATURE_KEYS.map((k) => (
                <tr key={k}>
                  <th scope="row" className="px-4 py-3 font-medium text-[var(--m-text-secondary)]">{FEATURE_LABEL[k][lang]}</th>
                  <td className="bg-emerald-500/5 px-4 py-3"><CellView cell={WHASALIA[k]} lang={lang} /></td>
                  <td className="px-4 py-3"><CellView cell={c.features[k]} lang={lang} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="alt-pricing" className="space-y-4">
        <h2 id="alt-pricing" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.pricingTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className={`${card} border-emerald-500/40`}>
            <p className="text-sm font-semibold text-emerald-500">Whasalia</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{ui.whasaliaPricing}</p>
            <Link href={lp('/pricing')} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-500 hover:underline">
              {ui.seePricing} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <div className={card}>
            <p className="text-sm font-semibold text-[var(--m-text-heading)]">{c.name}</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{c.pricing[lang]}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="alt-why" className="space-y-4">
        <h2 id="alt-why" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.whyTitle(c.name)}</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {c.reasons[lang].map((r) => (
            <li key={r} className={`${card} flex gap-3 text-sm leading-relaxed text-[var(--m-text-secondary)]`}>
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="alt-faq" className="space-y-4">
        <h2 id="alt-faq" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.faqTitle}</h2>
        <div className="divide-y divide-[var(--m-border-primary)] rounded-2xl border border-[var(--m-border-primary)]">
          {faqs.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-[var(--m-text-heading)] marker:hidden">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="alt-others" className="space-y-4">
        <h2 id="alt-others" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.othersTitle}</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={lp(`${ALTERNATIVES_BASE}/${o.slug}`)} className={`${card} block text-sm font-semibold text-[var(--m-text-heading)] transition-colors hover:border-emerald-500/40`}>
                {ui.h1(o.name)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="space-y-2 border-t border-[var(--m-border-primary)] pt-6 text-xs leading-relaxed text-[var(--m-text-muted)]">
        <p>{ui.disclaimer(c.name, checked)}</p>
        <p>
          {ui.sources}:{' '}
          {c.sources.map((s, i) => (
            <span key={s}>
              {i > 0 && ' · '}
              <a href={s} rel="nofollow noopener noreferrer" target="_blank" className="underline hover:text-emerald-500">
                {s.replace(/^https?:\/\//, '')}
              </a>
            </span>
          ))}
        </p>
      </footer>
    </div>
  );
}
