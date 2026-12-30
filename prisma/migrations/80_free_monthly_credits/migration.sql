-- Free credits renew every month: the signup gift now lasts until the
-- business's first monthly anniversary, and the billing cron resets it to the
-- configured amount on each anniversary while the business has no paid plan.
CREATE OR REPLACE FUNCTION public.billing_on_workspace_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
    AS $$
DECLARE
  cfg JSONB;
  credits INTEGER;
BEGIN
  INSERT INTO public.billing_accounts (workspace_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  SELECT value INTO cfg FROM public.platform_settings WHERE key = 'billing';
  credits := COALESCE((cfg->>'welcome_credits')::INTEGER, 100);
  IF credits > 0 THEN
    PERFORM public.grant_credits(NEW.id, credits, 'welcome', COALESCE(NEW.created_at, NOW()) + INTERVAL '1 month');
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block a signup because of billing.
  RAISE WARNING 'billing_on_workspace_created: %', SQLERRM;
  RETURN NEW;
END;
$$;
