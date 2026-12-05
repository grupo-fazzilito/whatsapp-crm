-- «Eliminar cuenta»: the account is deleted for real 2 days after the
-- request (automations cron). Until then it can only sign in to cancel.
-- deletion_restore keeps what the request switched off (channels, the plan's
-- renewal) so cancelling puts it back.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS delete_after timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_restore jsonb;
CREATE INDEX IF NOT EXISTS users_delete_after ON public.users (delete_after) WHERE delete_after IS NOT NULL;

-- A business whose only owner asked to delete their account: closed for
-- every member until it is deleted with the account.
ALTER TABLE public.workspaces ADD COLUMN IF NOT EXISTS deletion_pending_until timestamptz;
