import 'server-only'
import { lookup } from 'node:dns/promises'
import { prisma } from '@/lib/db/prisma'
import { CLIENT_SECRET_PREFIX, randomSecret, secretMatches, sha256Hex } from './tokens'
import { isAllowedRedirectUri, isPrivateAddress } from './redirect'

// OAuth clients: dynamic registration (RFC 7591) and client metadata
// documents (client_id = an https URL we fetch, cached a day).

export type AuthMethod = 'none' | 'client_secret_post' | 'client_secret_basic'

export interface OAuthClient {
  id: string
  name: string
  redirect_uris: string[]
  secret_hash: string | null
  auth_method: AuthMethod
}

export class ClientError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

const CIMD_TTL_MS = 24 * 60 * 60 * 1000

function cleanName(v: unknown): string {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80) : ''
  return s || 'App MCP'
}

function readRedirects(v: unknown): string[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 10) throw new ClientError('invalid_redirect_uri', 'redirect_uris must list 1 to 10 URIs.')
  for (const u of v) if (!isAllowedRedirectUri(u)) throw new ClientError('invalid_redirect_uri', `redirect_uri not allowed: ${String(u).slice(0, 200)}`)
  return [...new Set(v as string[])]
}

/** RFC 7591 registration. Returns the response body (secret shown once). */
export async function registerClient(body: Record<string, unknown>) {
  const redirect_uris = readRedirects(body.redirect_uris)
  const method = (body.token_endpoint_auth_method ?? 'none') as string
  if (!['none', 'client_secret_post', 'client_secret_basic'].includes(method)) {
    throw new ClientError('invalid_client_metadata', 'token_endpoint_auth_method must be none, client_secret_post or client_secret_basic.')
  }
  const grants = Array.isArray(body.grant_types) ? (body.grant_types as unknown[]) : ['authorization_code', 'refresh_token']
  if (grants.some((g) => g !== 'authorization_code' && g !== 'refresh_token')) {
    throw new ClientError('invalid_client_metadata', 'Only authorization_code and refresh_token grants are supported.')
  }
  const name = cleanName(body.client_name)
  const id = randomSecret('mcp_', 18)
  const secret = method === 'none' ? null : randomSecret(CLIENT_SECRET_PREFIX)
  const metadata = {
    token_endpoint_auth_method: method,
    client_uri: typeof body.client_uri === 'string' ? body.client_uri.slice(0, 300) : undefined,
    logo_uri: typeof body.logo_uri === 'string' ? body.logo_uri.slice(0, 300) : undefined,
  }
  await prisma.oauth_clients.create({
    data: { id, name, redirect_uris, secret_hash: secret ? sha256Hex(secret) : null, source: 'dcr', metadata },
  })
  return {
    client_id: id,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_name: name,
    redirect_uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: method,
  }
}

function isCimdId(id: string): boolean {
  try {
    const u = new URL(id)
    return u.protocol === 'https:' && u.pathname.length > 1 && !u.hash && !u.username && !u.password
  } catch {
    return false
  }
}

/** Fetches a client metadata document without reaching private networks. */
async function fetchCimd(id: string): Promise<{ name: string; redirect_uris: string[]; metadata: Record<string, unknown> }> {
  const url = new URL(id)
  const addrs = await lookup(url.hostname, { all: true }).catch(() => [])
  if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) throw new ClientError('invalid_client', 'The client metadata URL is not reachable.')
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } }).catch(() => null)
  if (!res || !res.ok) throw new ClientError('invalid_client', 'Could not fetch the client metadata document.')
  const text = await res.text()
  if (text.length > 64 * 1024) throw new ClientError('invalid_client', 'The client metadata document is too large.')
  let doc: Record<string, unknown>
  try {
    doc = JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new ClientError('invalid_client', 'The client metadata document is not JSON.')
  }
  if (doc.client_id !== id) throw new ClientError('invalid_client', 'client_id in the metadata document does not match its URL.')
  const method = (doc.token_endpoint_auth_method ?? 'none') as string
  if (method !== 'none') throw new ClientError('invalid_client', 'Only public clients (token_endpoint_auth_method "none") may use a metadata document.')
  return { name: cleanName(doc.client_name), redirect_uris: readRedirects(doc.redirect_uris), metadata: { token_endpoint_auth_method: 'none', client_uri: doc.client_uri, logo_uri: doc.logo_uri } }
}

function toClient(row: { id: string; name: string; redirect_uris: string[]; secret_hash: string | null; metadata: unknown }): OAuthClient {
  const m = (row.metadata ?? {}) as { token_endpoint_auth_method?: AuthMethod }
  return { id: row.id, name: row.name, redirect_uris: row.redirect_uris, secret_hash: row.secret_hash, auth_method: m.token_endpoint_auth_method ?? 'none' }
}

/** The client, or null. A metadata-document client is fetched (and refreshed daily). */
export async function getClient(id: string | null | undefined): Promise<OAuthClient | null> {
  if (!id || id.length > 500) return null
  const row = await prisma.oauth_clients.findUnique({ where: { id } }).catch(() => null)
  if (row && (row.source !== 'cimd' || (row.fetched_at && Date.now() - new Date(row.fetched_at).getTime() < CIMD_TTL_MS))) return toClient(row)
  if (!isCimdId(id)) return row ? toClient(row) : null
  const doc = await fetchCimd(id)
  const saved = await prisma.oauth_clients.upsert({
    where: { id },
    create: { id, name: doc.name, redirect_uris: doc.redirect_uris, source: 'cimd', metadata: doc.metadata as object, fetched_at: new Date() },
    update: { name: doc.name, redirect_uris: doc.redirect_uris, metadata: doc.metadata as object, fetched_at: new Date() },
  })
  return toClient(saved)
}

/** Client authentication at the token / revoke endpoints. */
export function authenticateClient(client: OAuthClient, presentedSecret: string | null): boolean {
  if (client.auth_method === 'none') return true
  return !!presentedSecret && secretMatches(presentedSecret, client.secret_hash)
}

/** client_id / client_secret from Basic auth or the form body. */
export function clientCredentials(request: Request, form: URLSearchParams): { id: string | null; secret: string | null } {
  const header = request.headers.get('authorization')
  const m = header ? /^Basic\s+(\S+)$/i.exec(header) : null
  if (m) {
    const decoded = Buffer.from(m[1], 'base64').toString('utf8')
    const i = decoded.indexOf(':')
    if (i > 0) return { id: decodeURIComponent(decoded.slice(0, i)), secret: decodeURIComponent(decoded.slice(i + 1)) }
  }
  return { id: form.get('client_id'), secret: form.get('client_secret') }
}
