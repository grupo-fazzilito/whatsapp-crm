-- Platform events for the Culqi plan: payment.paid on every recorded charge
-- (subscription_invoices) and payment.failed when a renewal can't be charged.

CREATE FUNCTION public.platform_webhook_on_plan_charge() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
BEGIN
  IF NOT public.platform_webhook_active() THEN RETURN NULL; END IF;
  PERFORM public.platform_webhook_emit_safe(NEW.workspace_id, 'payment.paid', jsonb_build_object(
    'payment', jsonb_build_object('id', NEW.invoice_id, 'provider', 'culqi', 'reason', NEW.reason,
      'amount', round(NEW.amount_cents / 100.0, 2), 'currency', NEW.currency, 'credits', NEW.tokens,
      'period_start', NEW.period_start, 'period_end', NEW.period_end,
      'workspace_name', (SELECT name FROM public.workspaces WHERE id = NEW.workspace_id), 'created_at', NEW.created_at)));
  RETURN NULL;
END;
$$;
CREATE TRIGGER platform_webhook_events AFTER INSERT ON public.subscription_invoices FOR EACH ROW EXECUTE FUNCTION public.platform_webhook_on_plan_charge();

CREATE FUNCTION public.platform_webhook_on_plan_failure() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
BEGIN
  IF NOT public.platform_webhook_active() THEN RETURN NULL; END IF;
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NULL; END IF;
  IF NOT (NEW.status = 'past_due' OR (NEW.status = 'canceled' AND NEW.end_reason = 'payment_failed')) THEN RETURN NULL; END IF;
  PERFORM public.platform_webhook_emit_safe(NEW.workspace_id, 'payment.failed', jsonb_build_object(
    'payment', jsonb_build_object('provider', 'culqi', 'status', NEW.status,
      'amount', round(NEW.price_cents / 100.0, 2), 'currency', NEW.currency, 'error', NEW.last_error,
      'plan_ended', NEW.status = 'canceled',
      'workspace_name', (SELECT name FROM public.workspaces WHERE id = NEW.workspace_id))));
  RETURN NULL;
END;
$$;
CREATE TRIGGER platform_webhook_plan_failure AFTER UPDATE OF status ON public.token_subscriptions FOR EACH ROW EXECUTE FUNCTION public.platform_webhook_on_plan_failure();

-- Both notify the super admins (on unless turned off).
CREATE OR REPLACE FUNCTION public.platform_notify(p_workspace uuid, p_type text, p_data jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
DECLARE
  v_disabled jsonb;
BEGIN
  IF p_type NOT IN ('user.signed_up', 'workspace.created', 'ticket.created', 'ticket.replied', 'complaint.created',
                    'payment.paid', 'payment.failed', 'tokens.low', 'tokens.depleted', 'channel.connected') THEN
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
