-- New AI agents answer in Spanish by default (Whasalia sells in Peru).
-- Existing agents keep their setting.
ALTER TABLE "ai_agents" ALTER COLUMN "language" SET DEFAULT 'es';
