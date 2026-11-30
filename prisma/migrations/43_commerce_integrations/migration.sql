-- Business integrations configured with the business's own credentials:
-- online stores (WooCommerce, VTEX, PrestaShop), Odoo and
-- Nubefact (Peruvian e-invoicing). One row per business and provider;
-- secrets are AES-GCM encrypted by the app before they get here.
CREATE TABLE public.business_integrations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id   uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider       text NOT NULL CHECK (provider IN ('nubefact', 'odoo', 'woocommerce', 'vtex', 'prestashop')),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'error', 'paused')),
  config         jsonb NOT NULL DEFAULT '{}'::jsonb,
  secrets        text NOT NULL,
  last_products_sync_at timestamptz,
  last_orders_sync_at   timestamptz,
  last_result    jsonb,
  last_error     text,
  syncing_since  timestamptz,
  connected_by   uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, provider)
);

-- Orders that came from an online store (or were sent to Odoo).
ALTER TABLE public.orders DROP CONSTRAINT orders_source_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_source_check
  CHECK ((source = ANY (ARRAY['ai'::text, 'chat_buttons'::text, 'manual'::text, 'webchat'::text, 'store'::text, 'whatsapp_catalog'::text, 'external'::text])));
ALTER TABLE public.orders ADD COLUMN external_source text CHECK (external_source IS NULL OR char_length(external_source) <= 40);
ALTER TABLE public.orders ADD COLUMN external_id text CHECK (external_id IS NULL OR char_length(external_id) <= 120);
ALTER TABLE public.orders ADD COLUMN external_url text;
ALTER TABLE public.orders ADD COLUMN odoo_order_id text;
CREATE UNIQUE INDEX orders_external_unique ON public.orders (workspace_id, external_source, external_id) WHERE external_id IS NOT NULL;

-- Electronic receipts (boleta / factura) issued through Nubefact.
CREATE TABLE public.e_invoices (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  order_id         uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  provider         text NOT NULL DEFAULT 'nubefact',
  doc_type         text NOT NULL CHECK (doc_type IN ('boleta', 'factura')),
  serie            text NOT NULL,
  numero           integer NOT NULL,
  customer_doc_type   text NOT NULL,
  customer_doc_number text,
  customer_name    text NOT NULL,
  currency         text NOT NULL,
  total            numeric(14, 2) NOT NULL,
  status           text NOT NULL CHECK (status IN ('accepted', 'pending', 'rejected')),
  sunat_description text,
  link             text,
  pdf_url          text,
  xml_url          text,
  sent_to_customer_at timestamptz,
  created_by       uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, serie, numero)
);
CREATE INDEX e_invoices_order ON public.e_invoices (order_id);
CREATE INDEX e_invoices_ws ON public.e_invoices (workspace_id, created_at DESC);
