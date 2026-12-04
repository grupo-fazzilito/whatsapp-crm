-- Close reasons: why a conversation was resolved ("Venta cerrada", "Spam"...).
-- The business keeps its list in workspaces.settings.inbox.close_reasons; the
-- chosen one is stored on the conversation and in the 'resolved' event
-- (data.reason), which the reports count.
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS close_reason text;
