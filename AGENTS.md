<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# New integrations go on the public site too

An integration is not finished until the public site shows it. Whenever you add a new integration (a channel, a store, an ERP, a CRM, a calendar or any other service), in the same branch:

1. **Integration page**: add it to `INTEGRATION_PAGES` in `src/lib/marketing/integration-pages.ts` (slug, i18n key, category, related pages) and write every text under `mktIntPages.<key>` in `src/i18n/messages/{es,en}/marketing-int.json`. The required keys are name, metaTitle (≤ 70 characters), metaDesc (≤ 170 characters), h1, intro, f1–f4, s1–s3 and q1/a1–q3/a3. Add its icon to `ICONS` in `src/app/[lang]/(marketing)/integrations/[slug]/page.tsx`. `src/lib/marketing/integration-pages.test.ts` checks the texts and the sitemap.
2. **Mention on the site**: add it to `ITEMS` (and to `SLUG` if the slug differs from the key) in `src/app/[lang]/(marketing)/integrations/page.tsx`, with its card under `mktIntegrations` in `marketing-a.json`. Add a new category to `mktIntegrations.categories` if needed. Name it in the features text (`mktFeatures.caps.integrations.desc` in `marketing-a.json`) and wherever the site lists integrations.
3. **Pricing cards**: add it to `INTEGRATIONS` in `src/components/marketing/pricing-cards.tsx`, so every plan lists it with a link to its page.
4. **Footer**: nothing to do. The «Integraciones» column of `src/components/marketing/footer.tsx` lists every `INTEGRATION_PAGES` entry, so step 1 already puts it there. Check that it shows up.
