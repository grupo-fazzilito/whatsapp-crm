import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { hasRole, type WorkspaceRole } from '@/lib/workspace/constants'
import { MCP_SCOPE } from './urls'
import { ACCESS_PREFIX, ACCESS_TTL_S, CODE_PREFIX, CODE_TTL_S, REFRESH_PREFIX, REFRESH_TTL_S, randomSecret, sha256Hex, verifyPkce } from './tokens'
import type { OAuthClient } from './clients'

// Authorization codes, access / refresh tokens and connections.

/**
 * Any active member may connect an app: it then works with that person's
 * role (and the business's active modules), exactly like the panel.
 */
export const MCP_MIN_ROLE: WorkspaceRole = 'agent'

export class GrantError extends Error {
  constructor(
    public code: 'invalid_grant' | 'invalid_request' | 'access_denied',
    message: string,
  ) {
    super(message)
  }
}

async function activeRole(userId: string, workspaceId: string): Promise<WorkspaceRole | null> {
  const m = await prisma.workspace_members
    .findFirst({ where: { user_id: userId, workspace_id: workspaceId, status: 'active' }, select: { role: true } })
    .catch(() => null)
  return (m?.role as WorkspaceRole | undefined) ?? null
}

/** The person approved: new connection + a single-use code. Returns the code. */
export async function approve(input: {
  client: OAuthClient
  userId: string
  workspaceId: string
  redirectUri: string
  codeChallenge: string
  resource: string | null
}): Promise<string> {
  if (!hasRole(await activeRole(input.userId, input.workspaceId), MCP_MIN_ROLE)) throw new GrantError('access_denied', 'You are not an active member of this business.')
  const connection = await prisma.mcp_connections.create({
    data: { workspace_id: input.workspaceId, user_id: input.userId, client_id: input.client.id, client_name: input.client.name, scope: MCP_SCOPE },
    select: { id: true },
  })
  const code = randomSecret(CODE_PREFIX)
  await prisma.oauth_codes.create({
    data: {
      code_hash: sha256Hex(code),
      connection_id: connection.id,
      redirect_uri: input.redirectUri,
      code_challenge: input.codeChallenge,
      resource: input.resource,
      expires_at: new Date(Date.now() + CODE_TTL_S * 1000),
    },
  })
  return code
}

export interface TokenResponse {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  refresh_token: string
  scope: string
}

async function issueTokens(connectionId: string): Promise<TokenResponse> {
  const access = randomSecret(ACCESS_PREFIX)
  const refresh = randomSecret(REFRESH_PREFIX)
  const now = Date.now()
  await prisma.oauth_tokens.createMany({
    data: [
      { token_hash: sha256Hex(access), connection_id: connectionId, kind: 'access', expires_at: new Date(now + ACCESS_TTL_S * 1000) },
      { token_hash: sha256Hex(refresh), connection_id: connectionId, kind: 'refresh', expires_at: new Date(now + REFRESH_TTL_S * 1000) },
    ],
  })
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL_S, refresh_token: refresh, scope: MCP_SCOPE }
}

/** authorization_code grant. */
export async function exchangeCode(client: OAuthClient, code: string, redirectUri: string | null, verifier: string | null): Promise<TokenResponse> {
  if (!code || !verifier) throw new GrantError('invalid_request', 'code and code_verifier are required.')
  const row = await prisma.oauth_codes.findUnique({ where: { code_hash: sha256Hex(code) }, include: { mcp_connections: true } })
  if (!row || row.mcp_connections.client_id !== client.id) throw new GrantError('invalid_grant', 'Unknown authorization code.')
  if (row.used_at) {
    // A code used twice: someone may have stolen it — kill the connection.
    await revokeConnection(row.connection_id)
    throw new GrantError('invalid_grant', 'Authorization code already used.')
  }
  if (new Date(row.expires_at).getTime() < Date.now()) throw new GrantError('invalid_grant', 'Authorization code expired.')
  if (redirectUri !== null && redirectUri !== row.redirect_uri) throw new GrantError('invalid_grant', 'redirect_uri does not match.')
  if (!verifyPkce(verifier, row.code_challenge)) throw new GrantError('invalid_grant', 'PKCE verification failed.')
  const { count } = await prisma.oauth_codes.updateMany({ where: { code_hash: row.code_hash, used_at: null }, data: { used_at: new Date() } })
  if (count === 0) throw new GrantError('invalid_grant', 'Authorization code already used.')
  if (row.mcp_connections.revoked_at) throw new GrantError('invalid_grant', 'The connection was revoked.')
  return issueTokens(row.connection_id)
}

/** refresh_token grant, rotating the refresh token. */
export async function refresh(client: OAuthClient, token: string): Promise<TokenResponse> {
  if (!token) throw new GrantError('invalid_request', 'refresh_token is required.')
  const row = await prisma.oauth_tokens.findUnique({ where: { token_hash: sha256Hex(token) }, include: { mcp_connections: true } })
  if (!row || row.kind !== 'refresh' || row.mcp_connections.client_id !== client.id) throw new GrantError('invalid_grant', 'Unknown refresh token.')
  if (row.revoked_at) {
    // Reuse of a rotated refresh token: revoke the whole connection.
    await revokeConnection(row.connection_id)
    throw new GrantError('invalid_grant', 'Refresh token already used.')
  }
  if (new Date(row.expires_at).getTime() < Date.now() || row.mcp_connections.revoked_at) throw new GrantError('invalid_grant', 'Refresh token expired or revoked.')
  const { count } = await prisma.oauth_tokens.updateMany({ where: { token_hash: row.token_hash, revoked_at: null }, data: { revoked_at: new Date() } })
  if (count === 0) throw new GrantError('invalid_grant', 'Refresh token already used.')
  return issueTokens(row.connection_id)
}

/** RFC 7009: revokes the token (a refresh token takes its connection down). Never throws. */
export async function revokeToken(client: OAuthClient, token: string): Promise<void> {
  const row = await prisma.oauth_tokens.findUnique({ where: { token_hash: sha256Hex(token) }, include: { mcp_connections: true } }).catch(() => null)
  if (!row || row.mcp_connections.client_id !== client.id) return
  if (row.kind === 'refresh') await revokeConnection(row.connection_id)
  else await prisma.oauth_tokens.updateMany({ where: { token_hash: row.token_hash }, data: { revoked_at: new Date() } })
}

export async function revokeConnection(connectionId: string): Promise<void> {
  const now = new Date()
  await prisma.mcp_connections.updateMany({ where: { id: connectionId, revoked_at: null }, data: { revoked_at: now } })
  await prisma.oauth_tokens.updateMany({ where: { connection_id: connectionId, revoked_at: null }, data: { revoked_at: now } })
}

export interface VerifiedAccess {
  connectionId: string
  workspaceId: string
  userId: string
  clientId: string
  clientName: string
  expiresAt: number
}

const LAST_USED_THROTTLE_MS = 60_000

/** A live access token → its connection; null when unknown, expired or revoked. */
export async function verifyAccessToken(token: string): Promise<VerifiedAccess | null> {
  if (!token.startsWith(ACCESS_PREFIX)) return null
  const row = await prisma.oauth_tokens.findUnique({ where: { token_hash: sha256Hex(token) }, include: { mcp_connections: true } }).catch(() => null)
  if (!row || row.kind !== 'access' || row.revoked_at || row.mcp_connections.revoked_at) return null
  const exp = new Date(row.expires_at).getTime()
  if (exp < Date.now()) return null
  const c = row.mcp_connections
  if (!c.last_used_at || Date.now() - new Date(c.last_used_at).getTime() > LAST_USED_THROTTLE_MS) {
    void prisma.mcp_connections.updateMany({ where: { id: c.id }, data: { last_used_at: new Date() } }).catch(() => undefined)
  }
  return { connectionId: c.id, workspaceId: c.workspace_id, userId: c.user_id, clientId: c.client_id, clientName: c.client_name, expiresAt: Math.floor(exp / 1000) }
}
