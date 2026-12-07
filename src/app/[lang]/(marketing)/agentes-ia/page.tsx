import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, MapPin, UserCheck } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { AGENTS_BASE, AGENTS_COPY } from '@/lib/marketing/agents';

type Props = { params: Promise<{ lang: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const ui = AGENTS_COPY[lang].hub;
  const url = localizedPath(lang, AGENTS_BASE);
  return {
    title: { absolute: ui.metaTitle },
    description: ui.metaDesc,
    alternates: { canonical: url, languages: languageAlternates(AGENTS_BASE) },
    openGraph: { title: ui.metaTitle, description: ui.metaDesc, url, locale: lang === 'es' ? 'es_PE' : 'en_US', alternateLocale: lang === 'es' ? 'en_US' : 'es_PE' },
    twitter: { title: ui.metaTitle, description: ui.metaDesc },
  };
}

/** Every AI agent in Whasalia: what it does, where it works and who it helps. */
export default async function AgentsHubPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ui = AGENTS_COPY[lang].hub;
  const lp = (p: string) => localizedPath(lang, p);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: ui.h1,
      url: `${SITE}${lp(AGENTS_BASE)}`,
      itemListElement: ui.agents.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.name, description: a.tagline })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: ui.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Whasalia', item: `${SITE}${lp('')}` },
        { '@type': 'ListItem', position: 2, name: ui.breadcrumb, item: `${SITE}${lp(AGENTS_BASE)}` },
      ],
    },
  ];

  const card = 'rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5';
  const cta = (
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
        {ui.cta} <ArrowRight className="size-4" aria-hidden />
      </Link>
      <span className="text-xs text-[var(--m-text-muted)]">{ui.ctaNote}</span>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-14 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <header className="max-w-3xl space-y-5">
        <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
          {ui.eyebrow}
        </span>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{ui.h1}</h1>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">{ui.intro}</p>
        {cta}
      </header>

      <section aria-labelledby="agents-list" className="space-y-5">
        <h2 id="agents-list" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.listTitle}</h2>
        <ul className="grid gap-5 md:grid-cols-2">
          {ui.agents.map((a) => (
            <li key={a.id} id={a.id} className={`${card} ${a.id === 'marian' ? 'border-emerald-500/40' : ''}`}>
              <article aria-labelledby={`agent-${a.id}`} className="flex h-full flex-col gap-4">
                <div className="space-y-2">
                  <h3 id={`agent-${a.id}`} className="text-lg font-bold text-[var(--m-text-heading)]">{a.name}</h3>
                  <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{a.tagline}</p>
                </div>
                <ul className="space-y-2">
                  {a.does.map((d) => (
                    <li key={d} className="flex gap-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-auto space-y-2 border-t border-[var(--m-border-primary)] pt-4 text-xs">
                  <div className="flex gap-2">
                    <dt className="flex shrink-0 items-center gap-1 font-semibold text-[var(--m-text-heading)]">
                      <MapPin className="size-3.5 text-emerald-500" aria-hidden /> {ui.whereLabel}:
                    </dt>
                    <dd className="text-[var(--m-text-tertiary)]">{a.where}</dd>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="flex items-center gap-1 font-semibold text-[var(--m-text-heading)]">
                      <UserCheck className="size-3.5 text-emerald-500" aria-hidden /> {ui.whoLabel}:
                    </dt>
                    {a.who.map((w) => (
                      <dd key={w} className="rounded-full bg-[var(--m-badge-bg)] px-2 py-0.5 font-medium text-emerald-600 dark:text-emerald-400">
                        {ui.audienceLabel[w]}
                      </dd>
                    ))}
                  </div>
                </dl>
                {a.link && (
                  <Link href={lp(a.link.href)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-500 hover:underline">
                    {a.link.label} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </article>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="agents-human" className="space-y-4">
        <h2 id="agents-human" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.humanTitle}</h2>
        <p className="max-w-3xl text-base leading-relaxed text-[var(--m-text-secondary)]">{ui.humanIntro}</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {ui.human.map((h) => (
            <li key={h} className={`${card} flex gap-3 text-sm leading-relaxed text-[var(--m-text-secondary)]`}>
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="agents-credits" className={`${card} space-y-3`}>
        <h2 id="agents-credits" className="text-xl font-bold text-[var(--m-text-heading)]">{ui.creditsTitle}</h2>
        <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{ui.credits}</p>
        <Link href={lp('/pricing')} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-500 hover:underline">
          {ui.pricingLink} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="agents-faq" className="space-y-4">
        <h2 id="agents-faq" className="text-2xl font-bold text-[var(--m-text-heading)]">{ui.faqTitle}</h2>
        <div className="divide-y divide-[var(--m-border-primary)] rounded-2xl border border-[var(--m-border-primary)]">
          {ui.faq.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-[var(--m-text-heading)] marker:hidden">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {cta}
    </div>
  );
}
