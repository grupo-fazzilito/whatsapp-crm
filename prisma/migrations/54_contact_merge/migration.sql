-- «Unir con otro contacto»: the same customer writing from two accounts of
-- one network (two Instagram profiles, two WhatsApp numbers...) ends up as
-- one contact with one chat per account. The chat remembers which of the
-- contact's identities it talks to, so replies go to that account and new
-- messages from each account keep landing in their own chat.
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS contact_identity_id uuid REFERENCES public.contact_identities(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_conversations_contact_identity
  ON public.conversations (contact_identity_id) WHERE contact_identity_id IS NOT NULL;

-- Timeline line "Contacto unido con …" in the chats of a merged contact.
-- Adds the type to whatever the constraint allows today (other migrations
-- may have added their own types).
DO $$
DECLARE def text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
   WHERE conrelid = 'public.conversation_events'::regclass AND conname = 'conversation_events_type_check';
  IF def IS NULL THEN
    RETURN;
  END IF;
  IF position('''contact_merged''' IN def) = 0 THEN
    EXECUTE 'ALTER TABLE public.conversation_events DROP CONSTRAINT conversation_events_type_check';
    EXECUTE 'ALTER TABLE public.conversation_events ADD CONSTRAINT conversation_events_type_check '
      || replace(def, 'ARRAY[', 'ARRAY[''contact_merged''::text, ');
  END IF;
END $$;
