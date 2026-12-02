-- Panel sections an agent may open (null = all). Owners and admins see everything.
ALTER TABLE workspace_members ADD COLUMN IF NOT EXISTS sections jsonb;
ALTER TABLE workspace_invitations ADD COLUMN IF NOT EXISTS sections jsonb;
