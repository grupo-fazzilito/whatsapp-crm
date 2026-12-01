-- Peru only, Culqi only: drop what Payment Latam (one-off credit purchases),
-- Stripe and sales regions left behind.

-- One-off credit purchases (Payment Latam).
DROP FUNCTION IF EXISTS public.apply_billing_payment(uuid, integer);
DROP FUNCTION IF EXISTS public.reverse_billing_payment(uuid);
ALTER TABLE public.credit_ledger DROP COLUMN IF EXISTS payment_id;
ALTER TABLE public.credit_lots DROP COLUMN IF EXISTS payment_id;
DROP TABLE IF EXISTS public.billing_payments;
DROP FUNCTION IF EXISTS public.platform_webhook_on_payment();

-- Credit grants no longer point at a purchase.
DROP FUNCTION IF EXISTS public.grant_credits(uuid, integer, text, timestamptz, uuid, text, uuid);
CREATE FUNCTION public.grant_credits(ws uuid, amount integer, src text, expires timestamptz, why text DEFAULT NULL, actor uuid DEFAULT NULL) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
DECLARE
  lot UUID;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'amount must be positive';
  END IF;
  INSERT INTO public.credit_lots (workspace_id, source, credits_total, credits_remaining, expires_at, note, created_by)
  VALUES (ws, src, amount, amount, expires, why, actor)
  RETURNING id INTO lot;
  INSERT INTO public.credit_ledger (workspace_id, kind, credits, lot_id, note, created_by)
  VALUES (ws, src, amount, lot, why, actor);
  -- New credits re-arm the low/depleted notifications.
  UPDATE public.billing_accounts SET low_notified_at = NULL, depleted_notified_at = NULL WHERE workspace_id = ws;
  RETURN lot;
END;
$$;

CREATE OR REPLACE FUNCTION public.billing_on_workspace_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
DECLARE
  cfg JSONB;
  credits INTEGER;
  months INTEGER;
BEGIN
  INSERT INTO public.billing_accounts (workspace_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  SELECT value INTO cfg FROM public.platform_settings WHERE key = 'billing';
  credits := COALESCE((cfg->>'welcome_credits')::INTEGER, 100);
  months := COALESCE((cfg->>'expiry_months')::INTEGER, 6);
  IF credits > 0 THEN
    PERFORM public.grant_credits(NEW.id, credits, 'welcome', NOW() + make_interval(months => GREATEST(months, 1)));
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block a signup because of billing.
  RAISE WARNING 'billing_on_workspace_created: %', SQLERRM;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_webhook_on_credit_lot() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
BEGIN
  IF NOT public.platform_webhook_active() THEN RETURN NULL; END IF;
  PERFORM public.platform_webhook_emit_safe(NEW.workspace_id, 'tokens.added', jsonb_build_object(
    'lot', jsonb_build_object('id', NEW.id, 'source', NEW.source, 'tokens', NEW.credits_total, 'expires_at', NEW.expires_at, 'note', NEW.note),
    'balance', public.credit_balance(NEW.workspace_id)));
  RETURN NULL;
END;
$$;

-- Platform events that only those purchases emitted.
CREATE OR REPLACE FUNCTION public.platform_notify(p_workspace uuid, p_type text, p_data jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
DECLARE
  v_disabled jsonb;
BEGIN
  IF p_type NOT IN ('user.signed_up', 'workspace.created', 'ticket.created', 'ticket.replied', 'complaint.created',
                    'tokens.low', 'tokens.depleted', 'channel.connected') THEN
    RETURN;
  END IF;
  -- Only the customer's replies; the admin's own answers don't notify.
  IF p_type = 'ticket.replied' AND COALESCE(p_data #>> '{message,author_role}', '') <> 'customer' THEN RETURN; END IF;
  SELECT value -> 'disabled' INTO v_disabled FROM public.platform_settings WHERE key = 'admin_notifications';
  IF v_disabled IS NULL THEN v_disabled := '["tokens.low"]'::jsonb; END IF;
  IF v_disabled ? p_type THEN RETURN; END IF;
  INSERT INTO public.platform_notifications (type, workspace_id, data) VALUES (p_type, p_workspace, COALESCE(p_data, '{}'::jsonb));
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'platform_notify % failed: %', p_type, SQLERRM;
END;
$$;
DELETE FROM public.platform_notifications WHERE type LIKE 'payment.%';
DELETE FROM public.platform_webhook_deliveries WHERE event_type LIKE 'payment.%';
UPDATE public.platform_webhook_endpoints
  SET events = array_remove(array_remove(array_remove(events, 'payment.created'), 'payment.paid'), 'payment.failed')
  WHERE events && ARRAY['payment.created', 'payment.paid', 'payment.failed'];
UPDATE public.platform_settings
  SET value = jsonb_set(value, '{disabled}', COALESCE((SELECT jsonb_agg(d) FROM jsonb_array_elements_text(value -> 'disabled') d WHERE d NOT LIKE 'payment.%'), '[]'::jsonb))
  WHERE key = 'admin_notifications' AND jsonb_typeof(value -> 'disabled') = 'array';

-- Sales regions.
ALTER TABLE public.workspaces DROP COLUMN IF EXISTS billing_region;

-- Stripe: its subscriptions and the invoice item column; Culqi in soles is the default.
DELETE FROM public.token_subscriptions WHERE provider = 'stripe';
ALTER TABLE public.token_subscriptions ALTER COLUMN provider SET DEFAULT 'culqi', ALTER COLUMN currency SET DEFAULT 'PEN';
ALTER TABLE public.subscription_invoices ALTER COLUMN currency SET DEFAULT 'PEN';
ALTER TABLE public.subscription_overage_periods DROP COLUMN IF EXISTS invoice_item_id;

-- Saved settings: the Payment Latam keys, and the billing fields of packs,
-- top-ups, regions and dollar prices (the soles move into base_price / step_price).
DELETE FROM public.platform_settings WHERE key IN ('payment_latam', 'stripe');
UPDATE public.platform_settings
  SET value = value - 'regions' - 'packs' - 'credit_price' - 'min_topup'
  WHERE key = 'billing';
UPDATE public.platform_settings
  SET value = jsonb_set(value, '{subscription}',
    ((value -> 'subscription') - 'pen_base_price' - 'pen_step_price' - 'max_tokens')
    || jsonb_build_object('currency', 'PEN')
    || jsonb_strip_nulls(jsonb_build_object(
         'base_price', value #> '{subscription,pen_base_price}',
         'step_price', value #> '{subscription,pen_step_price}')))
  WHERE key = 'billing' AND jsonb_typeof(value -> 'subscription') = 'object';
