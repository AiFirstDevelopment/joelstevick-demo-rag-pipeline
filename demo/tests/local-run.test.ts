// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The local run (`npm run local`, src/local.ts, wrangler.local.toml): the Worker at http://localhost:8787, the consent
// page's key form in place of the site's cookie, and nothing that reaches joelstevick.com. On the site's own origin the
// consent page is unchanged: no key form, no key route, and the local cookie signs no one in.
import { env } from 'cloudflare:test'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import searchLoopMain from '../../examples/search-loop/main.ts?raw'
import seed from '../../examples/local/seed.ts?raw'
import localConfig from '../wrangler.local.toml?raw'
import { localEmbed, localVectors } from '../src/local-models'
import { closeClients, consent, newDemo, site, upload, world, type World } from './mcp-support'

const LOCAL = 'http://localhost:8787'
const REDIRECT = 'http://127.0.0.1:53111/callback'

let w: World
beforeEach(async () => { w = await world() })
afterEach(closeClients)

const b64url = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const cookiesOf = (response: Response) => (response.headers as unknown as { getSetCookie(): string[] }).getSetCookie().map((line) => line.split(';')[0])
/** Every absolute http(s) address in a text. */
const addresses = (text: string) => [...text.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map(([url]) => url)

/** An MCP host connecting to the local Worker as a person at its browser would: the key form once, then Allow. */
async function connectLocally(key: string) {
  // Discovery from the 401, as Claude Code does.
  const first = await site(w, `${LOCAL}/mcp/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: '{}' })
  const metadataUrl = /resource_metadata="([^"]+)"/.exec(first.headers.get('WWW-Authenticate') ?? '')?.[1] ?? ''
  const resource = await (await site(w, metadataUrl)).json() as { resource: string; authorization_servers: string[] }
  const server = await (await site(w, `${resource.authorization_servers[0]}/.well-known/oauth-authorization-server`)).json() as Record<string, string>
  const registered = await (await site(w, server.registration_endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'Local Host', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none', grant_types: ['authorization_code'], response_types: ['code'] }),
  })).json() as { client_id: string }

  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)))
  const url = new URL(server.authorization_endpoint)
  for (const [name, value] of Object.entries({
    response_type: 'code', client_id: registered.client_id, redirect_uri: REDIRECT, scope: 'docs:read', state: 's',
    code_challenge: b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))), code_challenge_method: 'S256', resource: resource.resource,
  })) url.searchParams.set(name, value)

  // No site cookie here: the consent page asks for the key.
  const asked = await site(w, url.href)
  const form = await asked.text()
  const next = (/name="next" value="([^"]+)"/.exec(form)?.[1] ?? '').replace(/&#38;/g, '&')
  const kept = await site(w, `${LOCAL}/oauth/local-key`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key, next }).toString() })
  const cookie = cookiesOf(kept)

  // Back on the consent page with the key's cookie: Allow.
  const shown = await site(w, new URL(kept.headers.get('Location') ?? '/', LOCAL).href, { headers: { Cookie: cookie.join('; ') } })
  const html = await shown.text()
  const handle = /name="handle" value="([^"]+)"/.exec(html)?.[1] ?? ''
  const allowed = await site(w, url.href, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: [...cookie, ...cookiesOf(shown)].join('; ') },
    body: new URLSearchParams({ handle, decision: 'approve' }).toString(),
  })
  const code = new URL(allowed.headers.get('Location') ?? 'http://none/').searchParams.get('code') ?? ''
  const tokens = await (await site(w, server.token_endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: registered.client_id, code_verifier: verifier, resource: resource.resource }).toString(),
  })).json() as { access_token?: string }

  return { first, metadataUrl, resource, server, asked, form, next, kept, cookie, shown, html, allowed, token: tokens.access_token ?? '' }
}

/** The SDK's client on the local Worker's MCP endpoint. */
async function localClient(token: string) {
  const mcp = new Client({ name: 'local-host', version: '1.0.0' })
  await mcp.connect(new StreamableHTTPClientTransport(new URL(`${LOCAL}/mcp/demo`), {
    fetch: (input, init) => site(w, String(input instanceof Request ? input.url : input), init as RequestInit),
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  }))
  return mcp
}

describe('the local run', () => {
  it('the consent page asks for the seeded key once, keeps it, and an MCP host connects and searches', async () => {
    const demo = await newDemo(w, 'local:seed')
    await upload(w, demo.key, 'lease.pdf', ['The deposit is refunded within 21 days.', 'Ending the lease early takes 60 days of notice.'])
    const run = await connectLocally(demo.key)

    // The key form, on the local origin only, sending the browser back to the consent page it came from.
    expect(run.asked.status).toBe(401)
    expect(run.form).toContain('name="key"')
    expect(run.next.startsWith('/oauth/authorize?')).toBe(true)
    expect(run.kept.status).toBe(303)
    expect(run.cookie.some((c) => c.startsWith('demo_key='))).toBe(true)

    // Then the ordinary consent page, and a token for the local resource.
    expect(run.shown.status).toBe(200)
    expect(run.html).toContain('Allow Local Host')
    expect(run.html).not.toContain('name="key"')
    expect(run.token).not.toBe('')

    const mcp = await localClient(run.token)
    const found = await mcp.callTool({ name: 'search_documents', arguments: { query: 'notice to end the lease early' } })
    expect(found.isError).not.toBe(true)
    expect((found.structuredContent as { passages: { file: string }[] }).passages[0].file).toBe('lease.pdf')
    await mcp.close()
  })

  it('a wrong key is refused on the key form, and nothing is kept', async () => {
    const refused = await site(w, `${LOCAL}/oauth/local-key`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key: 'not-a-key', next: '/oauth/authorize?x=1' }).toString() })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toContain('That key does not open a demo here.')
    expect(cookiesOf(refused)).toEqual([])
  })

  it('the key form sends the browser nowhere but the consent page', async () => {
    const demo = await newDemo(w, 'local:seed')
    const kept = await site(w, `${LOCAL}/oauth/local-key`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key: demo.key, next: 'https://elsewhere.example/' }).toString() })
    expect(kept.headers.get('Location')).toBe('/oauth/authorize')
  })

  it('touches only localhost: discovery, the consent page, the empty-demo error, the search loop and the seed name no other address', async () => {
    const demo = await newDemo(w, 'local:seed')
    const run = await connectLocally(demo.key)

    // Every address the server hands a local host is the local Worker's.
    for (const url of [run.metadataUrl, ...addresses(JSON.stringify(run.resource)), ...addresses(JSON.stringify(run.server)), ...addresses(run.form), ...addresses(run.html)]) {
      expect(url.startsWith(`${LOCAL}/`) || url === LOCAL || url.startsWith('http://127.0.0.1:53111/'), url).toBe(true)
    }

    // The empty-demo error names no site.
    const mcp = await localClient(run.token)
    const empty = await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit' } })
    expect(empty.isError).toBe(true)
    expect(JSON.stringify(empty.content)).toContain('There are no documents in this demo yet. Upload a PDF first.')
    expect(JSON.stringify(empty.content)).not.toContain('joelstevick.com')
    await mcp.close()

    // The search loop's default server and the seed's Worker are the local one, and neither names the site.
    expect(searchLoopMain).toContain("const DEFAULT_SERVER = 'http://localhost:8787/mcp/demo'")
    expect(searchLoopMain).not.toContain('joelstevick.com')
    expect(seed).toContain("process.env.LOCAL_URL ?? 'http://localhost:8787'")
    expect(seed).not.toContain('joelstevick.com')

    // The local configuration binds nothing remote: no mailer, no Workers AI, no Vectorize.
    expect(localConfig).not.toMatch(/^\[\[services\]\]|^\[ai\]|^\[\[vectorize\]\]/m)
  })
})

describe('the site', () => {
  it('the consent page has no key field, the key route is not there, and the local cookie signs no one in', async () => {
    const demo = await newDemo(w, 'fp_site')

    // No demo cookie on the site: the site's own "open your demo" page, with no key field.
    const signedOut = await consent(w, undefined)
    expect(signedOut.status).toBe(401)
    expect(signedOut.html).toContain('Open your demo first')
    expect(signedOut.html).not.toContain('name="key"')

    // The local cookie, sent to the site, is not a sign-in.
    const withCookie = await site(w, signedOut.url, { headers: { Cookie: `demo_key=${demo.key}` } })
    expect(withCookie.status).toBe(401)
    expect(await withCookie.text()).not.toContain('name="key"')

    // The key route answers 404 on the site.
    const route = await site(w, '/oauth/local-key', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key: demo.key }).toString() })
    expect(route.status).toBe(404)
  })
})

describe('the local stand-ins for Workers AI and Vectorize', () => {
  it('finds the nearest vectors in a namespace, best first, and deletes by id', async () => {
    const kv = (env as unknown as { OAUTH_KV: KVNamespace }).OAUTH_KV
    const vectors = localVectors(kv)
    const texts = ['the deposit is refunded within 21 days', 'quiet hours are 10 pm to 7 am', 'pets need written consent']
    const values = await localEmbed(texts)
    await vectors.upsert('demoa', values.map((v, i) => ({ id: `demoa-u-${i}`, values: v })))
    await vectors.upsert('demob', [{ id: 'demob-u-0', values: values[0] }])

    const [question] = await localEmbed(['when is my deposit refunded'])
    expect(await vectors.query('demoa', question, 2)).toEqual(['demoa-u-0', expect.any(String)])
    await vectors.deleteByIds(['demoa-u-0'])
    expect(await vectors.query('demoa', question, 3)).not.toContain('demoa-u-0')
    // Another namespace is untouched.
    expect(await vectors.query('demob', question, 3)).toEqual(['demob-u-0'])
  })
})
