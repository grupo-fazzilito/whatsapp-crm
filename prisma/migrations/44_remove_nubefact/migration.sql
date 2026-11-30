-- Nubefact (e-invoicing) is no longer part of Whasalia: each business issues
-- its receipts from its own store or system.
DELETE FROM public.business_integrations WHERE provider = 'nubefact';
DROP TABLE IF EXISTS public.e_invoices;
ALTER TABLE public.business_integrations DROP CONSTRAINT business_integrations_provider_check;
ALTER TABLE public.business_integrations ADD CONSTRAINT business_integrations_provider_check
  CHECK (provider IN ('odoo', 'woocommerce', 'vtex', 'prestashop'));
UPDATE public.workspaces SET settings = jsonb_set(settings, '{integration_modules}', (settings->'integration_modules') - 'nubefact')
  WHERE settings ? 'integration_modules' AND settings->'integration_modules' ? 'nubefact';
