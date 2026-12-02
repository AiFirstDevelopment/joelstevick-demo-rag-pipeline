// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Runs the search loop (loop.ts) against the demo's MCP server from the command line. By default that is your local
// Worker (`npm run local`, then `npm run local:seed -- examples/pdfs/*.pdf`); MCP_URL names any other:
//
//   ANTHROPIC_API_KEY=... npm run search -- "What does the warranty cover?"
//
// The server needs OAuth, so the first call is answered 401. The SDK's client then does what Claude Code does:
// it reads the server's metadata documents, registers this program as a client, and sends you to the consent
// page in your browser, where you open your demo (on a local run, with the key the seed printed) and allow reading. The browser comes back to a small
// server on this machine (127.0.0.1) with a code, the SDK trades it for a token, and the loop starts.
// Tokens are kept in memory only, so each run asks again.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import {
  Client, StreamableHTTPClientTransport, UnauthorizedError,
  type OAuthClientMetadata, type OAuthClientProvider, type OAuthDiscoveryState, type StoredOAuthClientInformation, type StoredOAuthTokens,
} from '@modelcontextprotocol/client'
import { anthropic, searchLoop } from './loop'

/** The MCP server: your local Worker unless MCP_URL names another. */
export const DEFAULT_SERVER = 'http://localhost:8787/mcp/demo'
const SERVER = process.env.MCP_URL ?? DEFAULT_SERVER
const PORT = 53112
const REDIRECT = `http://127.0.0.1:${PORT}/callback`

/** The SDK's OAuth hooks: where the client's registration, the PKCE verifier and the tokens are kept. */
class InMemoryOAuth implements OAuthClientProvider {
  private client?: StoredOAuthClientInformation
  private saved?: StoredOAuthTokens
  private verifier = ''
  private discovery?: OAuthDiscoveryState

  get redirectUrl() { return REDIRECT }

  // Read access only: the consent page offers "Remove a file" separately, and this program never asks for it.
  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: 'Search loop example', redirect_uris: [REDIRECT], scope: 'docs:read',
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
    }
  }

  clientInformation() { return this.client }
  saveClientInformation(info: StoredOAuthClientInformation) { this.client = info }
  tokens() { return this.saved }
  saveTokens(tokens: StoredOAuthTokens) { this.saved = tokens }
  saveCodeVerifier(verifier: string) { this.verifier = verifier }
  codeVerifier() { return this.verifier }
  // Which authorization server the code was asked of, so the SDK can check the one that answers is the same (RFC 9207).
  saveDiscoveryState(state: OAuthDiscoveryState) { this.discovery = state }
  discoveryState() { return this.discovery }

  /** Opens the consent page in the browser (and prints it, in case that fails). */
  redirectToAuthorization(url: URL) {
    console.log(`\nAllow access in your browser:\n${url.href}\n`)
    const opener = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open'
    spawn(opener, [url.href], { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
  }
}

/** Waits for the browser to come back to 127.0.0.1, and returns the redirect's whole query: the code and the issuer (`iss`). */
function callbackFromBrowser(): Promise<URLSearchParams> {
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', REDIRECT)
      if (url.pathname !== '/callback') { response.writeHead(404).end(); return }

      const code = url.searchParams.get('code')
      response.writeHead(200, { 'Content-Type': 'text/plain' }).end(code ? 'Connected. You can close this tab.' : 'Access was not allowed.')
      server.close()
      if (code) resolve(url.searchParams)
      else reject(new Error(url.searchParams.get('error') ?? 'No code came back.'))
    })
    server.listen(PORT, '127.0.0.1')
  })
}

/** Connects the SDK's client to the server, going through the browser sign-in when the server asks for it. */
async function connect(): Promise<Client> {
  const oauth = new InMemoryOAuth()
  const client = new Client({ name: 'search-loop-example', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(SERVER), { authProvider: oauth })

  try {
    await client.connect(transport)
    return client
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) throw error
  }

  // The 401 sent the browser to the consent page; trade the code that comes back for a token, then connect again.
  await transport.finishAuth(await callbackFromBrowser())
  const signedIn = new Client({ name: 'search-loop-example', version: '1.0.0' })
  await signedIn.connect(new StreamableHTTPClientTransport(new URL(SERVER), { authProvider: oauth }))
  return signedIn
}

async function main() {
  const question = process.argv.slice(2).join(' ').trim()
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!question || !apiKey) {
    console.error('Usage: ANTHROPIC_API_KEY=... npm run search -- "your question"')
    process.exit(1)
  }

  const mcp = await connect()
  try {
    // Show each search as the model makes it, then the answer.
    const { answer, turns } = await searchLoop(question, mcp, anthropic(apiKey), (step) => {
      console.log(`→ ${step.tool} ${JSON.stringify(step.input)}${step.isError ? '  (failed)' : ''}`)
    })
    console.log(`\n${answer}\n\n(${turns} model calls)`)
  } finally {
    await mcp.close()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
