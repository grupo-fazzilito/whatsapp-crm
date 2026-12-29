"use client";

import React, { Suspense } from "react";
import { Shield } from "lucide-react";
import { useI18n, useLocalePath } from "@/i18n/client";
import { useSearchParams } from "next/navigation";
import { LegalCountrySwitch, LEGAL_VE_PARAM } from "@/components/marketing/legal-country";
import { CompanyDetails } from "@/components/marketing/company-details";

function PrivacyPolicyPageContent({ ve }: { ve: boolean }) {
  const { t } = useI18n();
  const ns = ve ? "mktPrivacyVe" : "mktPrivacy";
  const lp = useLocalePath();
  return (
    <div className="w-full max-w-4xl mx-auto px-4 md:px-6 py-20 space-y-10">
      <div className="space-y-4 border-b border-[var(--m-border-primary)] pb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-500/25 bg-emerald-950/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
          <Shield className="size-3" /> {t(`${ns}.badge`)}
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-[var(--m-text-heading)] tracking-tight">
          {t(`${ns}.title`)}
        </h1>
        <p className="text-xs text-[var(--m-text-muted)]">{t(`${ns}.updated`)}</p>
        <LegalCountrySwitch ve={ve} />
      </div>

      <div className="space-y-8 text-xs sm:text-sm text-[var(--m-text-secondary)] leading-relaxed">
        <p>
          {t(`${ns}.intro`)}
        </p>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s1.title`)}</h3>
          <p>
            {t(`${ns}.s1.body`)}
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[var(--m-text-tertiary)]">
            <li>{t(`${ns}.s1.i1`)}</li>
            <li>{t(`${ns}.s1.i2`)}</li>
            <li>{t(`${ns}.s1.i3`)}</li>
            {!ve && <li>{t(`${ns}.s1.i4`)}</li>}
            {!ve && <li>{t(`${ns}.s1.i5`)}</li>}
          </ul>
        </section>

        {!ve && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.purposes.title`)}</h3>
            <p>{t(`${ns}.purposes.body`)}</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>{t(`${ns}.purposes.i1`)}</li>
              <li>{t(`${ns}.purposes.i2`)}</li>
              <li>{t(`${ns}.purposes.i3`)}</li>
              <li>{t(`${ns}.purposes.i4`)}</li>
              <li>{t(`${ns}.purposes.i5`)}</li>
            </ul>
            <p>{t(`${ns}.purposes.after`)}</p>
          </section>
        )}


        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s2.title`)}</h3>
          <p>
            {t(`${ns}.s2.body`)}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s3.title`)}</h3>
          <p>
            {t(`${ns}.s3.body`)}
          </p>
        </section>

        {!ve && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.transfers.title`)}</h3>
            <p>{t(`${ns}.transfers.body`)}</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>{t(`${ns}.transfers.i1`)}</li>
              <li>{t(`${ns}.transfers.i2`)}</li>
              <li>{t(`${ns}.transfers.i3`)}</li>
              <li>{t(`${ns}.transfers.i4`)}</li>
              <li>{t(`${ns}.transfers.i5`)}</li>
              <li>{t(`${ns}.transfers.i6`)}</li>
              <li>{t(`${ns}.transfers.i7`)}</li>
              <li>{t(`${ns}.transfers.i8`)}</li>
            </ul>
            <p>{t(`${ns}.transfers.after`)}</p>
          </section>
        )}

        <section id="cookies" className="space-y-3 scroll-mt-24">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s4.title`)}</h3>
          <p>
            {t(`${ns}.s4.body`)}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s5.title`)}</h3>
          <p>
            {t(`${ns}.s5.body`)}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s6.title`)}</h3>
          <p>
            {t(`${ns}.s6.body`)}
          </p>
        </section>

        {!ve && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.incidents.title`)}</h3>
            <p>{t(`${ns}.incidents.body`)}</p>
          </section>
        )}

        {!ve && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.retention.title`)}</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>{t(`${ns}.retention.i1`)}</li>
              <li>{t(`${ns}.retention.i2`)}</li>
              <li>{t(`${ns}.retention.i3`)}</li>
              <li>{t(`${ns}.retention.i4`)}</li>
            </ul>
          </section>
        )}

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s7.title`)}</h3>
          <p>
            {t(`${ns}.s7.body`)}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s8.title`)}</h3>
          <p>
            {t(`${ns}.s8.before`)}<a href={lp("/data-deletion")} className="text-emerald-400 hover:underline">{t(`${ns}.s8.link`)}</a>{t(`${ns}.s8.after`)}
          </p>
        </section>

        {!ve && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.minors.title`)}</h3>
            <p>{t(`${ns}.minors.body`)}</p>
          </section>
        )}

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s9.title`)}</h3>
          <p>
            {t(`${ns}.s9.body`)}
          </p>
        </section>

        <section id="google-user-data" className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.google.title`)}</h3>
          <p>{t(`${ns}.google.intro`)}</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>{t(`${ns}.google.access`)}</li>
            <li>{t(`${ns}.google.use`)}</li>
            <li>{t(`${ns}.google.storage`)}</li>
            <li>{t(`${ns}.google.sharing`)}</li>
            <li>{t(`${ns}.google.revoke`)}</li>
          </ul>
          <p>
            {t(`${ns}.google.limitedBefore`)}
            <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">
              {t(`${ns}.google.limitedLink`)}
            </a>
            {t(`${ns}.google.limitedAfter`)}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.authorities.title`)}</h3>
          <p>
            {t(`${ns}.authorities.body`)}
          </p>
        </section>

        <section className="space-y-3 text-center pt-8 border-t border-[var(--m-border-primary)]/50">
          <h3 className="text-lg font-bold text-[var(--m-text-heading)]">{t(`${ns}.s10.title`)}</h3>
          <p>
            {t(`${ns}.s10.body`)}
          </p>
          <CompanyDetails emailLabel={t(`${ns}.s10.emailLabel`)} />
        </section>
      </div>
    </div>
  );
}

function PrivacyPolicyPageWithCountry() {
  return <PrivacyPolicyPageContent ve={useSearchParams().get("pais") === LEGAL_VE_PARAM} />;
}

/** Peru's version by default (also what is prerendered); ?pais=venezuela shows Venezuela's. */
export default function PrivacyPolicyPage() {
  return (
    <Suspense fallback={<PrivacyPolicyPageContent ve={false} />}>
      <PrivacyPolicyPageWithCountry />
    </Suspense>
  );
}
