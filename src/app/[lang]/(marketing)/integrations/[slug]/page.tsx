import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Boxes, CalendarCheck, CalendarClock, Camera, Check, Code2, Contact, Globe, MessageCircle, MessagesSquare, Music2, PlugZap, Send, ShoppingCart, type LucideIcon } from 'lucide-react';
import { LOCALES, isLocale } from '@/i18n/config';
import { createTranslator } from '@/i18n/translate';
import { languageAlternates, localizedPath } from '@/i18n/marketing-routes';
import { INTEGRATION_PAGES, integrationPage } from '@/lib/marketing/integration-pages';

type Props = { params: Promise<{ lang: string; slug: string }> };

const ICONS: Record<string, LucideIcon> = {
  whatsapp: MessageCircle,
  instagram: Camera,
  messenger: MessagesSquare,
  telegram: Send,
  tiktok: Music2,
  webchat: Globe,
  gcal: CalendarCheck,
  calendly: CalendarClock,
  woocommerce: ShoppingCart,
  vtex: ShoppingCart,
  prestashop: ShoppingCart,
  odoo: Boxes,
  zoho: Contact,
  mcp: PlugZap,
  api: Code2,
};

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '');

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => INTEGRATION_PAGES.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const page = integrationPage(slug);
  if (!isLocale(lang) || !page) return {};
  const t = createTranslator(lang);
  const path = `/integrations/${page.slug}`;
  const title = t(`mktIntPages.${page.key}.metaTitle`);
  const description = t(`mktIntPages.${page.key}.metaDesc`);
  const url = localizedPath(lang, path);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: { title, description, url, locale: lang === 'es' ? 'es_PE' : 'en_US', alternateLocale: lang === 'es' ? 'en_US' : 'es_PE' },
    twitter: { title, description },
  };
}

/** Public page of one integration (SEO): what it does, how to connect it, FAQ, related ones. */
export default async function IntegrationDetailPage({ params }: Props) {
  const { lang, slug } = await params;
  const page = integrationPage(slug);
  if (!isLocale(lang) || !page) notFound();
  const t = createTranslator(lang);
  const k = (key: string) => t(`mktIntPages.${page.key}.${key}`);
  const lp = (p: string) => localizedPath(lang, p);
  const Icon = ICONS[page.key] ?? PlugZap;
  const faqs = [1, 2, 3].map((n) => ({ q: k(`q${n}`), a: k(`a${n}`) }));
  const related = page.related.map((s) => integrationPage(s)).filter((p): p is NonNullable<typeof p> => !!p);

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
        { '@type': 'ListItem', position: 2, name: t('mktIntPages.ui.back'), item: `${SITE}${lp('/integrations')}` },
        { '@type': 'ListItem', position: 3, name: k('name'), item: `${SITE}${lp(`/integrations/${page.slug}`)}` },
      ],
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-14 px-4 py-16 md:px-6 md:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav aria-label={t('mktIntPages.ui.breadcrumb')}>
        <Link href={lp('/integrations')} className="inline-flex items-center gap-1 text-sm text-[var(--m-text-tertiary)] hover:text-emerald-500">
          <ArrowLeft className="size-4" aria-hidden /> {t('mktIntPages.ui.back')}
        </Link>
      </nav>

      <header className="max-w-3xl space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <Icon className="size-6" aria-hidden />
          </span>
          <span className="rounded-full border border-emerald-500/25 bg-[var(--m-badge-bg)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
            {t('mktIntPages.ui.eyebrow')} · {k('name')}
          </span>
        </div>
        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[var(--m-text-heading)] sm:text-5xl">{k('h1')}</h1>
        <p className="text-base leading-relaxed text-[var(--m-text-secondary)]">{k('intro')}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
            {t('mktIntPages.ui.cta')} <ArrowRight className="size-4" aria-hidden />
          </Link>
          {(page.key === 'mcp' || page.key === 'api') && (
            <Link href={`${lp('/api-docs')}${page.key === 'mcp' ? '#mcp' : ''}`} className="text-sm font-semibold text-emerald-500 hover:underline">
              {t('mktIntPages.ui.docs')}
            </Link>
          )}
          <span className="text-xs text-[var(--m-text-muted)]">{t('mktIntPages.ui.ctaNote')}</span>
        </div>
      </header>

      <section aria-labelledby="int-features" className="space-y-5">
        <h2 id="int-features" className="text-2xl font-bold text-[var(--m-text-heading)]">{t('mktIntPages.ui.features')}</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <li key={n} className="flex gap-3 rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 text-sm leading-relaxed text-[var(--m-text-secondary)]">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden />
              <span>{k(`f${n}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="int-how" className="space-y-5">
        <h2 id="int-how" className="text-2xl font-bold text-[var(--m-text-heading)]">{t('mktIntPages.ui.how')}</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="space-y-2 rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-500">{n}</span>
              <p className="text-sm leading-relaxed text-[var(--m-text-secondary)]">{k(`s${n}`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="int-faq" className="space-y-5">
        <h2 id="int-faq" className="text-2xl font-bold text-[var(--m-text-heading)]">{t('mktIntPages.ui.faq')}</h2>
        <div className="divide-y divide-[var(--m-border-primary)] rounded-2xl border border-[var(--m-border-primary)]">
          {faqs.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-[var(--m-text-heading)] marker:hidden">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--m-text-secondary)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="int-related" className="space-y-5">
        <h2 id="int-related" className="text-2xl font-bold text-[var(--m-text-heading)]">{t('mktIntPages.ui.related')}</h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {related.map((r) => {
            const RIcon = ICONS[r.key] ?? PlugZap;
            return (
              <li key={r.slug}>
                <Link href={lp(`/integrations/${r.slug}`)} className="flex h-full items-start gap-3 rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-card)] p-5 transition-colors hover:border-emerald-500/40">
                  <RIcon className="mt-0.5 size-5 shrink-0 text-emerald-400" aria-hidden />
                  <span>
                    <span className="block text-sm font-semibold text-[var(--m-text-heading)]">{t(`mktIntPages.${r.key}.name`)}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--m-text-tertiary)]">{t(`mktIntPages.${r.key}.metaDesc`)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
