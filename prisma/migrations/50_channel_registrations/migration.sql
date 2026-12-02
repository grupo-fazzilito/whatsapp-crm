-- Every channel ever connected, per business. Kept when the channel or the
-- business is deleted, so the admin sees the same WhatsApp / Instagram /
-- Facebook / TikTok / Telegram account reused across free accounts.
CREATE TABLE IF NOT EXISTS channel_registrations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type           text NOT NULL,
  external_id    text NOT NULL,
  workspace_id   uuid NOT NULL,
  workspace_name text,
  owner_email    text,
  handle         text,
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type, external_id, workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_channel_registrations_account ON channel_registrations (type, external_id);

CREATE OR REPLACE FUNCTION public.register_channel() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Web chat ids are made per business: nothing to compare.
  IF NEW.type = 'webchat' OR NEW.external_id IS NULL OR NEW.external_id = '' THEN
    RETURN NEW;
  END IF;
  INSERT INTO channel_registrations (type, external_id, workspace_id, workspace_name, owner_email, handle)
  SELECT NEW.type, NEW.external_id, NEW.workspace_id, w.name,
         (SELECT u.email FROM workspace_members m JOIN users u ON u.id = m.user_id
           WHERE m.workspace_id = NEW.workspace_id AND m.role = 'owner' ORDER BY m.created_at LIMIT 1),
         COALESCE(NEW.display_handle, NEW.name)
  FROM workspaces w WHERE w.id = NEW.workspace_id
  ON CONFLICT (type, external_id, workspace_id)
  DO UPDATE SET last_seen_at = now(), handle = COALESCE(EXCLUDED.handle, channel_registrations.handle);
  RETURN NEW;
EXCEPTION WHEN others THEN
  -- The log must never block connecting a channel.
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_register_channel ON channels;
CREATE TRIGGER trg_register_channel
  AFTER INSERT OR UPDATE OF external_id, workspace_id ON channels
  FOR EACH ROW EXECUTE FUNCTION public.register_channel();

-- Channels already connected.
INSERT INTO channel_registrations (type, external_id, workspace_id, workspace_name, owner_email, handle, first_seen_at)
SELECT c.type, c.external_id, c.workspace_id, w.name,
       (SELECT u.email FROM workspace_members m JOIN users u ON u.id = m.user_id
         WHERE m.workspace_id = c.workspace_id AND m.role = 'owner' ORDER BY m.created_at LIMIT 1),
       COALESCE(c.display_handle, c.name), COALESCE(c.created_at, now())
FROM channels c JOIN workspaces w ON w.id = c.workspace_id
WHERE c.type <> 'webchat' AND c.external_id <> ''
ON CONFLICT (type, external_id, workspace_id) DO NOTHING;

-- The admin took a free account's credits for reusing channels: the owner sees a notice once.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS abuse_notice_at timestamptz;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS abuse_notice_seen_at timestamptz;
