-- MCP connector: Whasalia as an OAuth 2.1 authorization server for MCP
-- clients (Claude, ChatGPT, Cursor...). A person signs in, picks one of
-- their businesses and approves; the client then acts as that person in
-- that business through /api/mcp. Secrets and tokens are stored hashed.

-- Apps that registered (dynamic registration) or that we fetched from
-- their client metadata document (client_id is then that https URL).
CREATE TABLE public.oauth_clients (
  id                   text PRIMARY KEY,
  name                 text NOT NULL,
  redirect_uris        text[] NOT NULL,
  secret_hash          text,
  source               text NOT NULL DEFAULT 'dcr' CHECK (source IN ('dcr', 'cimd')),
  metadata             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  fetched_at           timestamptz
);

-- One approval = one connection (person + business + app). Revoking it
-- kills its tokens.
CREATE TABLE public.mcp_connections (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  client_id     text NOT NULL REFERENCES public.oauth_clients(id) ON DELETE CASCADE,
  client_name   text NOT NULL,
  scope         text NOT NULL DEFAULT 'mcp',
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
CREATE INDEX mcp_connections_ws ON public.mcp_connections (workspace_id, created_at DESC);

-- Authorization codes (single use, 10 min, PKCE S256).
CREATE TABLE public.oauth_codes (
  code_hash       text PRIMARY KEY,
  connection_id   uuid NOT NULL REFERENCES public.mcp_connections(id) ON DELETE CASCADE,
  redirect_uri    text NOT NULL,
  code_challenge  text NOT NULL,
  resource        text,
  expires_at      timestamptz NOT NULL,
  used_at         timestamptz
);

-- Access (1 h) and refresh (60 days, rotated) tokens.
CREATE TABLE public.oauth_tokens (
  token_hash     text PRIMARY KEY,
  connection_id  uuid NOT NULL REFERENCES public.mcp_connections(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('access', 'refresh')),
  expires_at     timestamptz NOT NULL,
  revoked_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX oauth_tokens_connection ON public.oauth_tokens (connection_id);

-- What every MCP write did, with what is needed to undo it.
CREATE TABLE public.mcp_activity (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id   uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  connection_id  uuid REFERENCES public.mcp_connections(id) ON DELETE SET NULL,
  api_key_id     uuid REFERENCES public.api_keys(id) ON DELETE SET NULL,
  user_id        uuid REFERENCES public.users(id) ON DELETE SET NULL,
  client_name    text NOT NULL,
  tool           text NOT NULL,
  summary        text NOT NULL,
  target_type    text,
  target_id      text,
  undo           jsonb,
  undone_at      timestamptz,
  undone_by      uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mcp_activity_ws ON public.mcp_activity (workspace_id, created_at DESC);
