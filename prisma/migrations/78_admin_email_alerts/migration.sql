-- Super admin notifications also go out by email (cron). emailed_at marks
-- the ones already handled; past notifications count as handled so the
-- first run doesn't send the whole history.
ALTER TABLE public.platform_notifications ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ;
UPDATE public.platform_notifications SET emailed_at = now() WHERE emailed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_platform_notifications_unemailed
  ON public.platform_notifications (created_at) WHERE emailed_at IS NULL;
