-- The admin panel follows subscriptions: when each one started, when the
-- business asked to cancel, and when (and why) the plan ended.
ALTER TABLE public.token_subscriptions
  ADD COLUMN started_at timestamptz,
  ADD COLUMN cancel_requested_at timestamptz,
  ADD COLUMN ended_at timestamptz,
  ADD COLUMN end_reason text CHECK (end_reason IN ('canceled', 'payment_failed'));

-- Existing rows: the best dates there are.
UPDATE public.token_subscriptions SET started_at = created_at;
UPDATE public.token_subscriptions SET cancel_requested_at = updated_at
  WHERE cancel_at_period_end AND status IN ('active', 'trialing', 'past_due');
UPDATE public.token_subscriptions
  SET ended_at = updated_at,
      end_reason = CASE WHEN cancel_at_period_end THEN 'canceled' ELSE 'payment_failed' END
  WHERE status = 'canceled';
