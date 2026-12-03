-- Zoho CRM integration (free on every plan).
--
-- zoho_connections  One per workspace: the Zoho org it is connected to, the
--                   data center (accounts server + api_domain returned by
--                   Zoho's OAuth), the encrypted tokens, the settings
--                   (direction, conversations, field and stage mapping),
--                   the Notification (Watch) channel and the sync status.
-- zoho_links        Whasalia contact/deal ↔ Zoho record (module + id), with
--                   the hash of the values last synced (loop prevention).
-- zoho_queue        Outbox/inbox with retries and exponential backoff. Filled
--                   by the triggers below (every write path: inbox, API, AI,
--                   imports) and by Zoho's notifications; drained by the cron.
--
-- Loop prevention: writes made while applying a Zoho change run with
-- set_config('whasalia.zoho_inbound', '1', true) and the triggers skip them.

CREATE TABLE IF NOT EXISTS zoho_connections (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        uuid NOT NULL UNIQUE REFERENCES workspaces(id) ON DELETE CASCADE,
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invalid')),
  accounts_server     text NOT NULL,
  api_domain          text NOT NULL,
  location            text,
  org_id              text,
  org_name            text,
  user_name           text,
  user_email          text,
  refresh_token       text NOT NULL,
  access_token        text,
  token_expires_at    timestamptz,
  settings            jsonb NOT NULL DEFAULT '{}',
  meta                jsonb NOT NULL DEFAULT '{}',
  channel_id          text UNIQUE,
  channel_token       text,
  channel_expires_at  timestamptz,
  backfill            jsonb,
  stats               jsonb NOT NULL DEFAULT '{}',
  last_errors         jsonb NOT NULL DEFAULT '[]',
  last_error          text,
  last_sync_at        timestamptz,
  credits_day         date,
  credits_used        integer NOT NULL DEFAULT 0,
  paused_until        timestamptz,
  processing_since    timestamptz,
  connected_by        uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zoho_links (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  entity        text NOT NULL CHECK (entity IN ('contact', 'deal')),
  local_id      uuid NOT NULL,
  zoho_module   text NOT NULL CHECK (zoho_module IN ('Leads', 'Contacts', 'Deals')),
  zoho_id       text NOT NULL,
  last_hash     text,
  tags          text[] NOT NULL DEFAULT '{}',
  synced_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, entity, local_id)
);
CREATE INDEX IF NOT EXISTS idx_zoho_links_zoho ON zoho_links (workspace_id, zoho_module, zoho_id);

CREATE TABLE IF NOT EXISTS zoho_queue (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind             text NOT NULL CHECK (kind IN ('contact', 'deal', 'note', 'inbound')),
  ref_id           text NOT NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'failed')),
  attempts         integer NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  last_error       text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_zoho_queue_pending ON zoho_queue (workspace_id, kind, ref_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_zoho_queue_due ON zoho_queue (workspace_id, next_attempt_at) WHERE status = 'pending';

-- True when the workspace sends its changes to Zoho (default direction).
CREATE OR REPLACE FUNCTION public.zoho_outbound_on(p_workspace uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM zoho_connections
    WHERE workspace_id = p_workspace AND status = 'active'
      AND COALESCE(settings->>'direction', 'to_zoho') IN ('to_zoho', 'both'))
    AND COALESCE(current_setting('whasalia.zoho_inbound', true), '') <> '1'
$$;

CREATE OR REPLACE FUNCTION public.zoho_enqueue(p_workspace uuid, p_kind text, p_ref text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO zoho_queue (workspace_id, kind, ref_id) VALUES (p_workspace, p_kind, p_ref)
  ON CONFLICT (workspace_id, kind, ref_id) WHERE status = 'pending' DO NOTHING
$$;

-- contacts (profile fields), their tags and custom values → push the contact.
CREATE OR REPLACE FUNCTION public.zoho_on_contact() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ws uuid;
  v_contact uuid;
BEGIN
  IF TG_TABLE_NAME = 'contacts' THEN
    v_ws := NEW.workspace_id; v_contact := NEW.id;
    IF TG_OP = 'UPDATE' AND NEW.name IS NOT DISTINCT FROM OLD.name AND NEW.phone IS NOT DISTINCT FROM OLD.phone
      AND NEW.email IS NOT DISTINCT FROM OLD.email AND NEW.company IS NOT DISTINCT FROM OLD.company THEN
      RETURN NULL;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    v_ws := OLD.workspace_id; v_contact := OLD.contact_id;
  ELSE
    v_ws := NEW.workspace_id; v_contact := NEW.contact_id;
  END IF;
  IF public.zoho_outbound_on(v_ws) THEN
    PERFORM public.zoho_enqueue(v_ws, 'contact', v_contact::text);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'zoho_on_contact failed: %', SQLERRM;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS zoho_sync ON public.contacts;
CREATE TRIGGER zoho_sync AFTER INSERT OR UPDATE OF name, phone, email, company ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.zoho_on_contact();
DROP TRIGGER IF EXISTS zoho_sync ON public.contact_tags;
CREATE TRIGGER zoho_sync AFTER INSERT OR DELETE ON public.contact_tags
  FOR EACH ROW EXECUTE FUNCTION public.zoho_on_contact();
DROP TRIGGER IF EXISTS zoho_sync ON public.contact_custom_values;
CREATE TRIGGER zoho_sync AFTER INSERT OR UPDATE OF value ON public.contact_custom_values
  FOR EACH ROW EXECUTE FUNCTION public.zoho_on_contact();

-- deals → push the deal (stage, title, value, status, contact).
CREATE OR REPLACE FUNCTION public.zoho_on_deal() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.zoho_outbound_on(NEW.workspace_id) THEN
    PERFORM public.zoho_enqueue(NEW.workspace_id, 'deal', NEW.id::text);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'zoho_on_deal failed: %', SQLERRM;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS zoho_sync ON public.deals;
CREATE TRIGGER zoho_sync AFTER INSERT OR UPDATE OF stage_id, title, value, status, contact_id, expected_close_date ON public.deals
  FOR EACH ROW EXECUTE FUNCTION public.zoho_on_deal();

-- conversations closed → a note on the contact's Zoho record (unless "no notes").
CREATE OR REPLACE FUNCTION public.zoho_on_conversation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'closed' AND OLD.status IS DISTINCT FROM 'closed' AND public.zoho_outbound_on(NEW.workspace_id)
    AND EXISTS (SELECT 1 FROM zoho_connections WHERE workspace_id = NEW.workspace_id AND COALESCE(settings->>'conversations', 'last_message') <> 'none') THEN
    PERFORM public.zoho_enqueue(NEW.workspace_id, 'note', NEW.id::text || ':' || floor(extract(epoch FROM now()))::bigint::text);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'zoho_on_conversation failed: %', SQLERRM;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS zoho_sync ON public.conversations;
CREATE TRIGGER zoho_sync AFTER UPDATE OF status ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.zoho_on_conversation();
