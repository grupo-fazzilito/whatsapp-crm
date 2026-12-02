-- SUNAT electronic receipts for the plan charges (Culqi): one boleta (DNI,
-- CE, passport) or factura (RUC) per charge, issued through the shared
-- api-sunat service. The cron retries the ones SUNAT has not accepted yet.
CREATE TABLE public.sunat_receipts (
  invoice_id        text PRIMARY KEY REFERENCES public.subscription_invoices(invoice_id) ON DELETE CASCADE,
  workspace_id      uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  kind              text NOT NULL CHECK (kind IN ('boleta', 'factura')),
  serie             text NOT NULL,
  numero            integer,
  remote_id         text,
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'issued', 'accepted', 'rejected', 'error')),
  total_cents       integer NOT NULL,
  customer          jsonb NOT NULL DEFAULT '{}'::jsonb,
  sunat_code        text,
  sunat_description text,
  attempts          integer NOT NULL DEFAULT 0,
  last_error        text,
  next_try_at       timestamptz NOT NULL DEFAULT now(),
  emailed_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sunat_receipts_due ON public.sunat_receipts (next_try_at) WHERE status IN ('pending', 'issued', 'error');
CREATE INDEX sunat_receipts_workspace ON public.sunat_receipts (workspace_id, created_at DESC);
