-- Per-member permission: see the customers' phone and email. Owners and
-- admins always do; an agent without it sees them masked (+51 9•• ••• 678,
-- a•••@gmail.com) everywhere: inbox, contacts, orders, Marian, live updates.
-- Existing members keep seeing them (default true).

ALTER TABLE public.workspace_members ADD COLUMN IF NOT EXISTS can_see_contact_data boolean NOT NULL DEFAULT true;
ALTER TABLE public.workspace_invitations ADD COLUMN IF NOT EXISTS can_see_contact_data boolean NOT NULL DEFAULT true;
