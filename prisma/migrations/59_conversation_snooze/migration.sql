-- Snooze a conversation: it leaves the inbox views until snoozed_until, or
-- until the customer writes again, then comes back (the cron wakes it and
-- tells the assignee). snoozed_by = who snoozed it.

ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS snoozed_until timestamptz;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS snoozed_by uuid REFERENCES public.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_conversations_snoozed ON public.conversations (snoozed_until) WHERE snoozed_until IS NOT NULL;

ALTER TABLE public.conversation_events DROP CONSTRAINT conversation_events_type_check;
ALTER TABLE public.conversation_events ADD CONSTRAINT conversation_events_type_check
  CHECK (type = ANY (ARRAY['contact_merged', 'assigned', 'unassigned', 'transferred', 'resolved', 'reopened', 'priority', 'tag_added', 'tag_removed', 'call', 'ai_handover', 'ai_crm', 'origin', 'snoozed', 'unsnoozed']));
