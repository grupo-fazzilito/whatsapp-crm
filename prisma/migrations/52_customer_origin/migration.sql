-- Customer origin: which ad / post / campaign link brought each contact.
--
-- campaign_links: named links a business shares ("Influencer Ana", "Flyer
-- navidad"). /l/<code> counts the click and opens WhatsApp (prefilled text
-- ending in "(ref: <code>)"), Instagram (ig.me ?ref=) or Messenger (m.me ?ref=).
CREATE TABLE IF NOT EXISTS campaign_links (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel_id    uuid REFERENCES channels(id) ON DELETE SET NULL,
  channel_type  text NOT NULL CHECK (channel_type IN ('whatsapp', 'instagram', 'messenger')),
  name          text NOT NULL,
  code          text NOT NULL UNIQUE,
  message       text,
  clicks        integer NOT NULL DEFAULT 0,
  last_click_at timestamptz,
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campaign_links_workspace ON campaign_links (workspace_id, created_at DESC);

-- contact_touches: every time a contact arrives from an ad, a post or a
-- campaign link (a contact can come back through another ad). Reports use
-- the first touch per contact; contacts without touches are organic.
CREATE TABLE IF NOT EXISTS contact_touches (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  contact_id       uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  conversation_id  uuid REFERENCES conversations(id) ON DELETE SET NULL,
  channel_id       uuid REFERENCES channels(id) ON DELETE SET NULL,
  channel_type     text NOT NULL,
  source_type      text NOT NULL CHECK (source_type IN ('ad', 'post', 'link', 'other')),
  source_id        text,
  ref              text,
  campaign_link_id uuid REFERENCES campaign_links(id) ON DELETE SET NULL,
  headline         text,
  body             text,
  source_url       text,
  media_url        text,
  ctwa_clid        text,
  raw              jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contact_touches_contact ON contact_touches (workspace_id, contact_id, created_at);
CREATE INDEX IF NOT EXISTS idx_contact_touches_link ON contact_touches (campaign_link_id) WHERE campaign_link_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contact_touches_source ON contact_touches (workspace_id, source_type, source_id);

-- Timeline line in the chat for every arrival ("Llegó desde el anuncio «…»").
ALTER TABLE public.conversation_events DROP CONSTRAINT IF EXISTS conversation_events_type_check;
ALTER TABLE public.conversation_events ADD CONSTRAINT conversation_events_type_check
  CHECK (type = ANY (ARRAY['assigned', 'unassigned', 'transferred', 'resolved', 'reopened', 'priority', 'tag_added', 'tag_removed', 'call', 'ai_handover', 'ai_crm', 'origin']));
