-- «Programada» automations (trigger_type = 'time_based'): the last schedule
-- slot that ran, as local 'YYYY-MM-DDTHH:mm' in the workspace time zone.
-- The automations cron claims a slot with a conditional UPDATE on this
-- column, so overlapping cron runs never fire the same slot twice.
ALTER TABLE public.automations ADD COLUMN IF NOT EXISTS schedule_last_slot text;
