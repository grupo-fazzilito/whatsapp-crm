-- «Pagar en el local» per service in the online store:
--   null  = follow the store setting (Tienda online → General)
--   true  = always offer it for this service
--   false = never offer it (the customer pays now with Yape, Plin or a transfer)
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS pay_on_site boolean;
