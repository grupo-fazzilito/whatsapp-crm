-- Whasalia sells only in Peru: new businesses start on Lima time, and the
-- ones still on the old 'UTC' default (never chosen) move to it. Scheduled
-- automations and time conditions read this column.
ALTER TABLE workspaces ALTER COLUMN timezone SET DEFAULT 'America/Lima';
UPDATE workspaces SET timezone = 'America/Lima' WHERE timezone IS NULL OR timezone = 'UTC';
