// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

/**
 * OAuth 2.0 Token Exchange (RFC 8693) for the demo's MCP server (README.md, "The MCP server"; docs/mcp-oauth-flow.md).
 *
 * The MCP server must not pass the token it was given on to another API: that token's audience is the MCP server
 * (`<origin>/mcp/demo`), and an API that accepted it would be trusting a token that was never issued for it. So when
 * the MCP server needs the document store, it trades the caller's token for a new one, issued for the store, at the
 * authorization server's token endpoint, and calls the store with that. Three parts, in the order a request meets them:
 *
 *   1. THE EXCHANGE, at `POST <origin>/oauth/token` with grant_type token-exchange. The OAuth library answers every
 *      other grant at that endpoint; this one is caught before it (oauth.ts) because the library's own exchange can
 *      only re-issue a token for the same resource and the same scopes, and the store is another resource with its own.
 *   2. THE DOCUMENT STORE, `GET <origin>/api/docs-store/files`: a downstream API with its own audience. It accepts only
 *      a token the exchange issued for it.
 *   3. THE MCP SERVER AS A CLIENT, `filesFromStore`: exchange, then call the store as the same user. The MCP server's
 *      resource list (mcp.ts) is built from it.
 *
 * Exchanged tokens live in the KV namespace OAUTH_KV beside the library's, under `exchanged:<SHA-256 of the token>`,
 * and KV deletes each one when it expires. The token itself is never stored.
 *
 * The MCP server's client secret is a Worker secret, `DOCS_STORE_CLIENT_SECRET` (`npx wrangler secret put
 * DOCS_STORE_CLIENT_SECRET`), read from the environment and never written in the code. Without it no exchange succeeds.
 */
import { json, sha256, type Env } from './app'
import { validateMcpToken } from './oauth'
import { READ } from './mcp'

/** The Worker's bindings, plus the client secret of `mcp-demo-server` (a Worker secret, set with wrangler, never in the code). */
export type ExchangeEnv = Env & { DOCS_STORE_CLIENT_SECRET?: string }

/** The grant type and token type RFC 8693 defines (sections 2.1 and 3). */
export const TOKEN_EXCHANGE = 'urn:ietf:params:oauth:grant-type:token-exchange'
export const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token'

/** The one client allowed to exchange: the MCP server itself, a confidential client with a secret. */
export const EXCHANGE_CLIENT = 'mcp-demo-server'
/** The one scope the store knows: reading the list of the user's files. */
export const STORE_SCOPE = 'documents:read'
/** How long an exchanged token lasts, in seconds: long enough for one call, never longer than the token it came from. */
export const EXCHANGED_LIFETIME = 300

/** The store's address, which is also its audience: the `resource` an exchange must name. */
export const storeResource = (origin: string) => `${origin}/api/docs-store`
/** Where exchanged tokens are kept, by the hash of the token. */
const kvKey = (hash: string) => `exchanged:${hash}`

/** What is stored for an exchanged token. `sub` is the user: the demo whose files the token may read. */
interface Exchanged {
  sub: string
  client_id: string
  /** The app the person connected, whose token was exchanged; kept so a record shows who acted for whom. */
  subject_client_id: string
  aud: string
  scope: string
  exp: number
}

// ─── 1. THE EXCHANGE ─────────────────────────────────────────────────────────────────────────────────────────────

/** An error from the token endpoint in RFC 6749 section 5.2's shape. Never cached. */
function oauthError(status: number, error: string, description: string, extra: Record<string, string> = {}): Response {
  return json(status, { error, error_description: description }, { 'Cache-Control': 'no-store', Pragma: 'no-cache', ...extra })
}

/** Whether two strings are equal, in time that does not depend on where they differ. Both are hashed first, so the lengths match. */
async function sameSecret(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([given, expected].map((text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
  return crypto.subtle.timingSafeEqual(a, b)
}

/**
 * Who the client says it is, from HTTP Basic or from the form (client_secret_basic or client_secret_post,
 * RFC 6749 section 2.3.1). Using both at once is refused, as that section requires.
 */
function clientCredentials(request: Request, form: URLSearchParams): { id: string; secret: string } | 'both' | null {
  const header = request.headers.get('Authorization') ?? ''
  const posted = form.has('client_secret')

  if (header.startsWith('Basic ')) {
    if (posted) return 'both'
    // Basic is base64("id:secret"), each part form-urlencoded first (RFC 6749 section 2.3.1).
    let decoded = ''
    try { decoded = atob(header.slice(6).trim()) } catch { return null }
    const colon = decoded.indexOf(':')
    if (colon < 0) return null
    try {
      return { id: decodeURIComponent(decoded.slice(0, colon).replace(/\+/g, ' ')), secret: decodeURIComponent(decoded.slice(colon + 1).replace(/\+/g, ' ')) }
    } catch { return null }
  }

  if (posted) return { id: form.get('client_id') ?? '', secret: form.get('client_secret') ?? '' }
  return null
}

/** Whether a token request asks for token exchange. Read from a copy, so the library still gets the whole body otherwise. */
export async function isTokenExchange(request: Request): Promise<boolean> {
  return new URLSearchParams(await request.clone().text()).get('grant_type') === TOKEN_EXCHANGE
}

/**
 * `POST /oauth/token` with grant_type token-exchange. In order: authenticate the client, check the request's
 * parameters, validate the subject token as the library would for the MCP server, then issue a short-lived token
 * for the store, for the same user, and answer as RFC 8693 section 2.2.1 says.
 */
export async function tokenExchange(request: Request, env: ExchangeEnv, origin: string): Promise<Response> {
  // The token endpoint takes a form body (RFC 6749 section 3.2).
  const form = new URLSearchParams(await request.text())

  // 1. The client: only the MCP server, with its secret (a Worker secret, never in the code).
  const client = clientCredentials(request, form)
  if (client === 'both') return oauthError(400, 'invalid_request', 'Use one client authentication method, not two.')
  const expected = env.DOCS_STORE_CLIENT_SECRET ?? ''
  if (client === null || client.id !== EXCHANGE_CLIENT || expected === '' || !(await sameSecret(client.secret, expected))) {
    // 401 with a Basic challenge, as RFC 6749 section 5.2 asks of invalid_client.
    return oauthError(401, 'invalid_client', 'Client authentication failed.', { 'WWW-Authenticate': 'Basic realm="joelstevick.com"' })
  }

  // 2. The parameters RFC 8693 section 2.1 defines, as far as this server supports them.
  const subjectToken = form.get('subject_token') ?? ''
  if (subjectToken === '') return oauthError(400, 'invalid_request', 'subject_token is required.')
  if (form.get('subject_token_type') !== ACCESS_TOKEN_TYPE) return oauthError(400, 'invalid_request', `subject_token_type must be ${ACCESS_TOKEN_TYPE}.`)
  if (form.has('actor_token')) return oauthError(400, 'invalid_request', 'actor_token is not supported.')
  const requested = form.get('requested_token_type')
  if (requested !== null && requested !== ACCESS_TOKEN_TYPE) return oauthError(400, 'invalid_request', `requested_token_type must be ${ACCESS_TOKEN_TYPE}.`)

  // The target: the store, named by `resource` (RFC 8707) or `audience`. Any other target is refused.
  const store = storeResource(origin)
  const targets = [...form.getAll('resource'), ...form.getAll('audience')]
  if (targets.length === 0) return oauthError(400, 'invalid_request', `resource is required: ${store}.`)
  if (targets.some((target) => target !== store)) return oauthError(400, 'invalid_target', `Tokens are exchanged only for ${store}.`)

  // The scope: the store's one scope, which is also what is issued when none is asked for.
  const scope = (form.get('scope') ?? STORE_SCOPE).split(' ').filter(Boolean)
  if (scope.length === 0 || scope.some((one) => one !== STORE_SCOPE)) return oauthError(400, 'invalid_scope', `The only scope for ${store} is ${STORE_SCOPE}.`)

  // 3. The subject token: a live access token the library issued for the MCP server, with permission to read. RFC 8693
  // section 2.2.2 says an invalid or unacceptable subject token is answered with invalid_request.
  const subject = await validateMcpToken(env, origin, subjectToken)
  if (subject === null) return oauthError(400, 'invalid_request', 'subject_token is not a valid access token for the MCP server.')
  if (!subject.scope.includes(READ)) return oauthError(400, 'invalid_request', `subject_token does not carry ${READ}.`)

  // 4. Issue: 32 random bytes, kept only as their hash, for the same user and never past the subject's own expiry.
  const now = Math.floor(Date.now() / 1000)
  const expiresIn = Math.min(EXCHANGED_LIFETIME, subject.expiresAt - now)
  if (expiresIn < 1) return oauthError(400, 'invalid_request', 'subject_token has expired.')
  const accessToken = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const record: Exchanged = { sub: subject.userId, client_id: EXCHANGE_CLIENT, subject_client_id: subject.clientId, aud: store, scope: STORE_SCOPE, exp: now + expiresIn }
  // KV keeps a value at least 60 seconds; the expiry above is what the store checks.
  await env.OAUTH_KV!.put(kvKey(await sha256(accessToken)), JSON.stringify(record), { expirationTtl: Math.max(60, expiresIn) })

  // 5. The answer RFC 8693 section 2.2.1 defines.
  return json(200, {
    access_token: accessToken,
    issued_token_type: ACCESS_TOKEN_TYPE,
    token_type: 'Bearer',
    expires_in: expiresIn,
    scope: STORE_SCOPE,
  }, { 'Cache-Control': 'no-store', Pragma: 'no-cache' })
}

// Bytes as base64url without padding.
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

// ─── 2. THE DOCUMENT STORE ───────────────────────────────────────────────────────────────────────────────────────

/** A refusal with the Bearer challenge of RFC 6750 section 3; no error code when no token was sent at all. */
function challenge(status: number, error?: string, description?: string): Response {
  const parts = ['realm="docs-store"', ...(error === undefined ? [] : [`error="${error}"`, `error_description="${description}"`]), ...(error === 'insufficient_scope' ? [`scope="${STORE_SCOPE}"`] : [])]
  return json(status, error === undefined ? { error: 'unauthorized' } : { error, error_description: description }, { 'WWW-Authenticate': `Bearer ${parts.join(', ')}`, 'Cache-Control': 'no-store' })
}

/**
 * `GET <origin>/api/docs-store/files`: the calling user's files. The token is looked up by its hash among the tokens
 * the exchange issued; an MCP access token forwarded unchanged is not among them, so it is refused like any token
 * not issued for this audience. Then the audience, the expiry and the scope are checked on what was found.
 */
export async function docsStoreRoute(request: Request, env: ExchangeEnv, origin: string): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname !== '/api/docs-store/files') return json(404, { error: 'not found' })
  if (request.method !== 'GET') return json(405, { error: 'method not allowed' }, { Allow: 'GET' })

  // The bearer token (RFC 6750 section 2.1).
  const header = request.headers.get('Authorization') ?? ''
  if (!/^Bearer\s+\S+$/i.test(header)) return challenge(401)
  const token = header.replace(/^Bearer\s+/i, '')

  // Only a token issued for this audience, still live, with the store's scope.
  const found = await env.OAUTH_KV!.get<Exchanged>(kvKey(await sha256(token)), 'json')
  if (found === null || found.aud !== storeResource(origin)) return challenge(401, 'invalid_token', 'The token was not issued for this API.')
  if (found.exp <= Math.floor(Date.now() / 1000)) return challenge(401, 'invalid_token', 'The token has expired.')
  if (!found.scope.split(' ').includes(STORE_SCOPE)) return challenge(403, 'insufficient_scope', `The token does not carry ${STORE_SCOPE}.`)

  // The user's files and nothing else: the user is the token's, never anything in the request.
  const rows = await env.DB.prepare('SELECT rowid AS id, name, pages FROM files WHERE demo_id = ? ORDER BY rowid').bind(found.sub).all<StoredFile>()
  return json(200, { files: rows.results }, { 'Cache-Control': 'no-store' })
}

/** A file as the store lists it: its id, name and page count. */
export interface StoredFile { id: number; name: string; pages: number }

// ─── 3. THE MCP SERVER AS A CLIENT ───────────────────────────────────────────────────────────────────────────────

/**
 * The caller's files, read the way a separate service would be: exchange the caller's MCP token for a store token,
 * then call the store with it. Both requests are the real HTTP requests, handed to the two handlers above in this
 * Worker without a network hop, so they cost one KV write and two KV reads, and nothing else.
 */
export async function filesFromStore(env: ExchangeEnv, origin: string, mcpToken: string): Promise<StoredFile[]> {
  // The exchange, authenticated with the MCP server's client secret (HTTP Basic).
  const exchanged = await tokenExchange(new Request(`${origin}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${btoa(`${EXCHANGE_CLIENT}:${env.DOCS_STORE_CLIENT_SECRET ?? ''}`)}`,
    },
    body: new URLSearchParams({
      grant_type: TOKEN_EXCHANGE,
      subject_token: mcpToken,
      subject_token_type: ACCESS_TOKEN_TYPE,
      resource: storeResource(origin),
      scope: STORE_SCOPE,
    }),
  }), env, origin)
  if (!exchanged.ok) throw new Error(`token exchange failed: ${exchanged.status} ${await exchanged.text()}`)
  const { access_token } = (await exchanged.json()) as { access_token: string }

  // The store, called as the same user with the new token.
  const listed = await docsStoreRoute(new Request(`${storeResource(origin)}/files`, { headers: { Authorization: `Bearer ${access_token}` } }), env, origin)
  if (!listed.ok) throw new Error(`document store refused: ${listed.status}`)
  return ((await listed.json()) as { files: StoredFile[] }).files
}
