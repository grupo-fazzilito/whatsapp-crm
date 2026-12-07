-- Inbox scope chosen when inviting an agent ('all' | 'assigned' | 'teams'),
-- copied to workspace_members.inbox_scope when the invitation is accepted.
ALTER TABLE workspace_invitations ADD COLUMN IF NOT EXISTS inbox_scope text NOT NULL DEFAULT 'all';
DO $$ BEGIN
  ALTER TABLE workspace_invitations ADD CONSTRAINT workspace_invitations_inbox_scope_check CHECK (inbox_scope IN ('all', 'assigned', 'teams'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
