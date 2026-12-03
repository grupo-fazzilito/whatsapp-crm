-- What the inbox shows an agent: every conversation ('all', the default),
-- only those assigned to them ('assigned'), or those of their teams plus
-- the ones assigned to them ('teams'). Owners and admins always see all.
ALTER TABLE workspace_members ADD COLUMN IF NOT EXISTS inbox_scope text NOT NULL DEFAULT 'all';
DO $$ BEGIN
  ALTER TABLE workspace_members ADD CONSTRAINT workspace_members_inbox_scope_check CHECK (inbox_scope IN ('all', 'assigned', 'teams'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
