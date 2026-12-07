-- Marian chat history: each person's chats with the assistant, per business.
-- Kept 30 days after the last message (purged by the automations cron).
CREATE TABLE assistant_chats (
  id           uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        text NOT NULL DEFAULT '',
  lines        jsonb NOT NULL DEFAULT '[]',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_chats_owner ON assistant_chats (workspace_id, user_id, updated_at DESC);
CREATE INDEX assistant_chats_updated ON assistant_chats (updated_at);
