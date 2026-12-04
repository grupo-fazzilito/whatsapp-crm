-- Tags put on a chat are its customer's tags too: copy the ones applied
-- before the inbox kept both in sync, so the contact panel, CRM, broadcasts
-- and automations see them.
INSERT INTO contact_tags (workspace_id, contact_id, tag_id)
SELECT DISTINCT ct.workspace_id, c.contact_id, ct.tag_id
FROM conversation_tags ct
JOIN conversations c ON c.id = ct.conversation_id
WHERE c.contact_id IS NOT NULL
ON CONFLICT (contact_id, tag_id) DO NOTHING;
