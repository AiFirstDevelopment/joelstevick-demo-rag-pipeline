// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Token exchange (RFC 8693) and the document store (demo/src/token-exchange.ts), through the Worker's routes as the
// site forwards them: a real MCP access token from the whole OAuth flow, exchanged at /oauth/token, then used at
// /api/docs-store/files. And the MCP server's resource list, which reads through both.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sha256 } from '../src/app'
import { client, closeClients, connect, EXCHANGE_SECRET, MCP, newDemo, site, upload, world, type World } from './mcp-support'

const SITE = 'https://joelstevick.com'
const TOKEN = `${SITE}/oauth/token`
const STORE = `${SITE}/api/docs-store`
const FILES = `${STORE}/files`
const ACCESS = 'urn:ietf:params:oauth:token-type:access_token'

let w: World
beforeEach(async () => { w = await world() })
afterEach(closeClients)

/** A demo with one PDF of the given name, and a connected app's MCP token for it. */
async function connected(fingerprint: string, file: string) {
  const demo = await newDemo(w, fingerprint)
  await upload(w, demo.key, file, ['Page one.'])
  return { demo, ...(await connect(w, demo.key)) }
}

/** HTTP Basic for the MCP server's client. */
const basic = (secret: string, id = 'mcp-demo-server') => `Basic ${btoa(`${id}:${secret}`)}`

/** A token-exchange request, with the right parameters unless the test changes one. */
function exchangeFor(subjectToken: string, change: Record<string, string | null> = {}, authorization: string | null = basic(EXCHANGE_SECRET)) {
  const params: Record<string, string | null> = {
    grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
    subject_token: subjectToken,
    subject_token_type: ACCESS,
    resource: STORE,
    scope: 'documents:read',
    ...change,
  }
  const body = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== null))
  return site(w, TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(authorization === null ? {} : { Authorization: authorization }) },
    body: body.toString(),
  })
}

/** The store called with a bearer token. */
const store = (token: string | null) => site(w, FILES, token === null ? {} : { headers: { Authorization: `Bearer ${token}` } })

describe('the token exchange', () => {
  it('issues a short-lived token for the store, for the right client and a docs:read token', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    const response = await exchangeFor(a.token)

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = (await response.json()) as Record<string, unknown>
    expect(body).toMatchObject({ issued_token_type: ACCESS, token_type: 'Bearer', expires_in: 300, scope: 'documents:read' })
    expect(typeof body.access_token).toBe('string')
    expect(body.access_token).not.toBe(a.token)

    // Stored by its hash only, for the same user, with the requesting client and the store's audience.
    const kv = w.env.OAUTH_KV as KVNamespace
    const record = await kv.get(`exchanged:${await sha256(String(body.access_token))}`, 'json')
    expect(record).toMatchObject({ sub: a.demo.id, client_id: 'mcp-demo-server', subject_client_id: a.clientId, aud: STORE, scope: 'documents:read' })
  })

  it('accepts client_secret_post too, and defaults the scope', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    const response = await exchangeFor(a.token, { client_id: 'mcp-demo-server', client_secret: EXCHANGE_SECRET, scope: null }, null)
    expect(response.status).toBe(200)
    expect(((await response.json()) as { scope: string }).scope).toBe('documents:read')
  })

  it('refuses a wrong secret, an unknown client or no authentication with 401 invalid_client', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    for (const authorization of [basic('wrong-secret'), basic(EXCHANGE_SECRET, 'someone-else'), null]) {
      const response = await exchangeFor(a.token, {}, authorization)
      expect(response.status).toBe(401)
      expect(response.headers.get('WWW-Authenticate')).toMatch(/^Basic /)
      expect(((await response.json()) as { error: string }).error).toBe('invalid_client')
    }
  })

  it('refuses a subject token without docs:read, an unknown one, or one of the wrong type, with invalid_request', async () => {
    const a = await connected('fp_a', 'warranty.pdf')

    // A refresh narrowed to offline_access alone gives an MCP token without docs:read.
    const narrowed = (await (await site(w, a.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: a.refresh ?? '', client_id: a.clientId, scope: 'offline_access', resource: MCP }).toString(),
    })).json()) as { access_token: string; scope: string }
    expect(narrowed.scope).not.toContain('docs:read')

    for (const [token, change] of [[narrowed.access_token, {}], ['u:g:not-a-real-token', {}], [a.token, { subject_token_type: 'urn:ietf:params:oauth:token-type:id_token' }]] as const) {
      const response = await exchangeFor(token, change)
      expect(response.status).toBe(400)
      expect(((await response.json()) as { error: string }).error).toBe('invalid_request')
    }
  })

  it('refuses any target but the store with invalid_target, and any scope but documents:read with invalid_scope', async () => {
    const a = await connected('fp_a', 'warranty.pdf')

    const elsewhere = await exchangeFor(a.token, { resource: 'https://evil.example/api' })
    expect(elsewhere.status).toBe(400)
    expect(((await elsewhere.json()) as { error: string }).error).toBe('invalid_target')

    const itself = await exchangeFor(a.token, { resource: MCP })
    expect(((await itself.json()) as { error: string }).error).toBe('invalid_target')

    const wider = await exchangeFor(a.token, { scope: 'documents:read docs:write' })
    expect(wider.status).toBe(400)
    expect(((await wider.json()) as { error: string }).error).toBe('invalid_scope')
  })

  it('leaves every other grant to the library', async () => {
    // A refresh still works at the same endpoint.
    const a = await connected('fp_a', 'warranty.pdf')
    const refreshed = await site(w, a.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: a.refresh ?? '', client_id: a.clientId, resource: MCP }).toString(),
    })
    expect(refreshed.status).toBe(200)
  })
})

describe('the document store', () => {
  it('accepts the exchanged token and returns only that demo’s files', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    const b = await connected('fp_b', 'secret-plans.pdf')

    const exchanged = (await (await exchangeFor(a.token)).json()) as { access_token: string }
    const response = await store(exchanged.access_token)
    expect(response.status).toBe(200)
    const { files } = (await response.json()) as { files: { name: string; pages: number }[] }
    expect(files.map((file) => file.name)).toEqual(['warranty.pdf'])

    // B's own exchanged token sees only B's.
    const forB = (await (await exchangeFor(b.token)).json()) as { access_token: string }
    expect(((await (await store(forB.access_token)).json()) as { files: { name: string }[] }).files.map((file) => file.name)).toEqual(['secret-plans.pdf'])
  })

  it('refuses an MCP access token forwarded unchanged with 401 invalid_token (no passthrough)', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    const response = await store(a.token)
    expect(response.status).toBe(401)
    expect(response.headers.get('WWW-Authenticate')).toMatch(/^Bearer realm="docs-store", error="invalid_token"/)
  })

  it('refuses no token, an unknown token and an expired one with 401', async () => {
    const a = await connected('fp_a', 'warranty.pdf')

    const none = await store(null)
    expect(none.status).toBe(401)
    expect(none.headers.get('WWW-Authenticate')).toBe('Bearer realm="docs-store"')

    expect((await store('not-a-token')).status).toBe(401)

    // A token whose expiry has passed, though KV still holds it (KV keeps a value at least a minute).
    const kv = w.env.OAUTH_KV as KVNamespace
    await kv.put(`exchanged:${await sha256('expired-token')}`, JSON.stringify({ sub: a.demo.id, client_id: 'mcp-demo-server', subject_client_id: a.clientId, aud: STORE, scope: 'documents:read', exp: Math.floor(Date.now() / 1000) - 1 }))
    const expired = await store('expired-token')
    expect(expired.status).toBe(401)
    expect(expired.headers.get('WWW-Authenticate')).toContain('expired')
  })

  it('refuses a token stored for another audience, and one without documents:read', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    const kv = w.env.OAUTH_KV as KVNamespace
    const later = Math.floor(Date.now() / 1000) + 300

    await kv.put(`exchanged:${await sha256('other-audience')}`, JSON.stringify({ sub: a.demo.id, client_id: 'mcp-demo-server', subject_client_id: a.clientId, aud: MCP, scope: 'documents:read', exp: later }))
    expect((await store('other-audience')).status).toBe(401)

    await kv.put(`exchanged:${await sha256('no-scope')}`, JSON.stringify({ sub: a.demo.id, client_id: 'mcp-demo-server', subject_client_id: a.clientId, aud: STORE, scope: 'something:else', exp: later }))
    const unscoped = await store('no-scope')
    expect(unscoped.status).toBe(403)
    expect(unscoped.headers.get('WWW-Authenticate')).toContain('insufficient_scope')
  })
})

describe('the MCP server reads through the exchange', () => {
  it('lists its resources from the store, as the caller, and never another demo’s files', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    await connected('fp_b', 'secret-plans.pdf')

    const kv = w.env.OAUTH_KV as KVNamespace
    const before = (await kv.list({ prefix: 'exchanged:' })).keys.length

    const mcp = await client(w, a.token)
    expect((await mcp.listResources()).resources.map((resource) => resource.name)).toEqual(['warranty.pdf'])

    // The list went through an exchange: one more exchanged token is stored.
    expect((await kv.list({ prefix: 'exchanged:' })).keys.length).toBe(before + 1)
  })

  it('cannot list its resources without the client secret', async () => {
    const a = await connected('fp_a', 'warranty.pdf')
    w.env.DOCS_STORE_CLIENT_SECRET = undefined
    const mcp = await client(w, a.token)
    await expect(mcp.listResources()).rejects.toThrow()
  })
})
