-- Collisions in the shared inbox.
--
-- conversation_presence  Who has a conversation open right now and whether they
--                        are typing. One row per person and conversation,
--                        refreshed by a heartbeat; rows older than a minute are
--                        stale (hidden, and swept as people come and go).
-- conversation_access    Write access to a conversation assigned to someone
--                        else: a request (pending → granted / denied) or a
--                        direct entry (an admin, or the assignee was away).
--                        Valid only while the conversation keeps the assignee
--                        it was given for (assignee_id).
-- Both are pushed to the open inboxes through realtime_notify.

CREATE TABLE IF NOT EXISTS conversation_presence (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state            text NOT NULL DEFAULT 'viewing' CHECK (state IN ('viewing', 'typing')),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_conversation_presence_conv ON conversation_presence (conversation_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS conversation_access (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignee_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'granted', 'denied', 'direct')),
  decided_by       uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  decided_at       timestamptz,
  UNIQUE (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_conversation_access_ws ON conversation_access (workspace_id, status);

DROP TRIGGER IF EXISTS realtime_notify ON public.conversation_presence;
CREATE TRIGGER realtime_notify AFTER INSERT OR UPDATE OR DELETE ON public.conversation_presence
  FOR EACH ROW EXECUTE FUNCTION public.realtime_notify();
DROP TRIGGER IF EXISTS realtime_notify ON public.conversation_access;
CREATE TRIGGER realtime_notify AFTER INSERT OR UPDATE OR DELETE ON public.conversation_access
  FOR EACH ROW EXECUTE FUNCTION public.realtime_notify();

-- "Bea wants to write in this chat" reaches the assignee as a notification.
ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type = ANY (ARRAY['mention', 'assigned', 'transferred', 'system', 'billing', 'handover', 'order', 'report', 'access']));
