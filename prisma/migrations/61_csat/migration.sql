-- Satisfaction survey (CSAT): when a person resolves a conversation and the
-- business turned it on (settings.inbox.csat.enabled), the customer is asked
-- to rate the attention from 1 to 5. One row per survey sent.
--
--   sent       waiting for the rating (until expires_at)
--   answered   rated; a comment may still come (until comment_until)
--   commented  rated and commented
-- A 'sent' row past expires_at was never answered.

CREATE TABLE IF NOT EXISTS csat_surveys (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  contact_id       uuid REFERENCES contacts(id) ON DELETE SET NULL,
  channel_id       uuid,
  channel_type     text,
  agent_id         uuid REFERENCES users(id) ON DELETE SET NULL,
  status           text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'answered', 'commented')),
  rating           smallint CHECK (rating BETWEEN 1 AND 5),
  comment          text,
  sent_at          timestamptz NOT NULL DEFAULT now(),
  expires_at       timestamptz NOT NULL,
  answered_at      timestamptz,
  comment_until    timestamptz
);
CREATE INDEX IF NOT EXISTS idx_csat_surveys_conv ON csat_surveys (conversation_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_csat_surveys_ws ON csat_surveys (workspace_id, sent_at);

ALTER TABLE public.conversation_events DROP CONSTRAINT conversation_events_type_check;
ALTER TABLE public.conversation_events ADD CONSTRAINT conversation_events_type_check
  CHECK (type = ANY (ARRAY['contact_merged', 'assigned', 'unassigned', 'transferred', 'resolved', 'reopened', 'priority', 'tag_added', 'tag_removed', 'call', 'ai_handover', 'ai_crm', 'origin', 'snoozed', 'unsnoozed', 'csat']));
