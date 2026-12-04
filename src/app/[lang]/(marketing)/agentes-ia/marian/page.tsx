import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, MessageCircle, ShieldCheck } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { AGENTS_BASE, AGENTS_COPY, MARIAN_PATH } from '@/lib/marketing/agents';

type Props = { params: Promise<{ lang: string }> };

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');
const AVATAR = '/images/marian.svg';

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const ui = AGENTS_COPY[lang].marian;
  const url = localizedPath(lang, MARIAN_PATH);
  return {
    title: { absolute: ui.metaTitle },
    description: ui.metaDesc,
    alternates: { canonical: url, languages: languageAlternates(MARIAN_PATH) },
    openGraph: { title: ui.metaTitle, description: ui.metaDesc, url, locale: lang === 'es' ? 'es_PE' : 'en_US', alternateLocale: lang === 'es' ? 'en_US' : 'es_PE' },
    twitter: { title: ui.metaTitle, description: ui.metaDesc },
  };
}

/** Marian, the assistant inside the panel: what to ask her, benefits, privacy, price and FAQ. */
export default async function MarianPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { hub, marian: ui } = AGENTS_COPY[lang];
  const lp = (p: string) => localizedPath(lang, p);

  const jsonLd = [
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
        { '@type': 'ListItem', position: 2, name: hub.breadcrumb, item: `${SITE}${lp(AGENTS_BASE)}` },
        { '@type': 'ListItem', position: 3, name: ui.breadcrumb, item: `${SITE}${lp(MARIAN_PATH)}` },
      ],
    },
  ];

  const card = 'rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5';
  const h2 = 'text-2xl font-bold text-[var(--m-text-heading)]';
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

      <nav aria-label={ui.back}>
        <Link href={lp(AGENTS_BASE)} className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500">
          <ArrowLeft className="size-4" aria-hidden /> {ui.back}
        </Link>
      </nav>

      <header className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <div className="max-w-3xl space-y-5">
          <span className="inline-block rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-500 uppercase">
            {ui.eyebrow}
          </span>
          <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{ui.h1}</h1>
          <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">{ui.intro}</p>
          {cta}
        </div>
        <Image src={AVATAR} alt={ui.avatarAlt} width={200} height={200} priority className="mx-auto size-40 rounded-full border-4 border-emerald-500/30 md:size-52" />
      </header>

      <section aria-labelledby="marian-examples" className="space-y-4">
        <h2 id="marian-examples" className={h2}>{ui.examplesTitle}</h2>
        <p className="max-w-3xl text-base leading-relaxed text-[var(--m-text-secondary)]">{ui.examplesIntro}</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {ui.examples.map((e) => (
            <li key={e.ask} className={`${card} space-y-3`}>
              <p className="flex items-start gap-2 font-semibold text-[var(--m-text-heading)]">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
                <q>{e.ask}</q>
              </p>
              <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{e.answer}</p>
              {e.adminOnly && (
                <span className="inline-block rounded-full bg-[var(--m-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{ui.adminBadge}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="marian-benefits" className="space-y-4">
        <h2 id="marian-benefits" className={h2}>{ui.benefitsTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ui.benefits.map((b) => (
            <li key={b.title} className={card}>
              <h3 className="font-semibold text-[var(--m-text-heading)]">{b.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{b.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="marian-day" className="space-y-4">
        <h2 id="marian-day" className={h2}>{ui.dayTitle}</h2>
        <ol className="space-y-3 border-l-2 border-emerald-500/30 pl-5">
          {ui.day.map((d) => (
            <li key={d.when}>
              <p className="text-xs font-bold tracking-wider text-emerald-500 uppercase">{d.when}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--m-text-secondary)]">{d.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="marian-roles" className="space-y-4">
        <h2 id="marian-roles" className={h2}>{ui.rolesTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {ui.roles.map((r) => (
            <li key={r.title} className={card}>
              <h3 className="font-semibold text-[var(--m-text-heading)]">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{r.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="marian-customers" className="space-y-4">
        <h2 id="marian-customers" className={h2}>{ui.customersTitle}</h2>
        <ul className="space-y-3">
          {ui.customers.map((c) => (
            <li key={c} className="flex gap-3 text-sm leading-relaxed text-[var(--m-text-secondary)]">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="marian-privacy" className="space-y-4">
        <h2 id="marian-privacy" className={h2}>{ui.privacyTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {ui.privacy.map((p) => (
            <li key={p.title} className={`${card} flex gap-3`}>
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-hidden />
              <div>
                <h3 className="font-semibold text-[var(--m-text-heading)]">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="marian-price" className={`${card} space-y-3 border-emerald-500/40`}>
        <h2 id="marian-price" className="text-xl font-bold text-[var(--m-text-heading)]">{ui.priceTitle}</h2>
        <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{ui.price}</p>
        <Link href={lp('/pricing')} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-500 hover:underline">
          {hub.pricingLink} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="marian-faq" className="space-y-4">
        <h2 id="marian-faq" className={h2}>{ui.faqTitle}</h2>
        <div className="divide-y divide-[var(--m-border-primary)] rounded-2xl border border-[var(--m-border-primary)]">
          {ui.faq.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-[var(--m-text-heading)] marker:hidden">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="marian-others" className={`${card} space-y-3`}>
        <h2 id="marian-others" className="text-xl font-bold text-[var(--m-text-heading)]">{ui.othersTitle}</h2>
        <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{ui.othersBody}</p>
        <Link href={lp(AGENTS_BASE)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-500 hover:underline">
          {ui.othersLink} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      {cta}
    </div>
  );
}
