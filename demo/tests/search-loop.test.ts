// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The search loop (examples/search-loop/loop.ts) against the real MCP server in the Worker, signed in with OAuth
// as a host is, with a scripted model in place of Claude: the model is offered only the read-only tool, its
// searches reach the documents, a call to a tool it was not offered is refused, and its last reply is the answer.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAX_TURNS, MODEL, searchLoop, type Reply } from '../../examples/search-loop/loop'
import { client, closeClients, connect, newDemo, page, upload, world, type World } from './mcp-support'

let w: World
beforeEach(async () => { w = await world() })
afterEach(closeClients)

/** A model that replies from a script, and keeps every request it was sent. */
function scripted(replies: Reply[]) {
  const requests: any[] = []
  return {
    requests,
    call: async (body: Record<string, unknown>) => {
      requests.push(structuredClone(body))
      const reply = replies.shift()
      if (reply === undefined) throw new Error('The script has no more replies.')
      return reply
    },
  }
}

const search = (id: string, query: string): Reply => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'search_documents', input: { query } }] })

/** A demo with the warranty PDF, signed in with read access, and the SDK's client on the server. */
async function signedIn() {
  const demo = await newDemo(w, 'fp_loop')
  await upload(w, demo.key, 'warranty.pdf', ['Our warranty covers parts for two years.', 'Labour is covered for ninety days after delivery.'])
  const { token } = await connect(w, demo.key)
  return { demo, mcp: await client(w, token) }
}

describe('search loop', () => {
  it('offers the model only the read-only tool, runs its searches on the server and returns its answer', async () => {
    const { mcp } = await signedIn()
    const model = scripted([
      search('t1', 'warranty parts'),
      search('t2', 'labour cover'),
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Parts are covered for two years (warranty.pdf, page 1).' }] },
    ])

    const steps: string[] = []
    const result = await searchLoop('What does the warranty cover?', mcp, model.call, (step) => steps.push(step.tool))

    expect(result.answer).toBe('Parts are covered for two years (warranty.pdf, page 1).')
    expect(result.turns).toBe(3)
    expect(steps).toEqual(['search_documents', 'search_documents'])

    // Every request names the model and offers search_documents alone, never ask_documents or remove_file.
    for (const request of model.requests) {
      expect(request.model).toBe(MODEL)
      expect(request.tools.map((tool: { name: string }) => tool.name)).toEqual(['search_documents'])
    }

    // The second request carries the first search's passages back to the model, with file and page.
    const firstResults = model.requests[1].messages.at(-1).content
    expect(firstResults[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1', is_error: false })
    expect(firstResults[0].content).toContain('[warranty.pdf, page 1]')
    expect(firstResults[0].content).toContain('two years')
  })

  it('refuses a tool it did not offer, and the file stays', async () => {
    const { demo, mcp } = await signedIn()
    const model = scripted([
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'r1', name: 'remove_file', input: { file: 'warranty.pdf' } }] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I cannot remove files.' }] },
    ])

    const result = await searchLoop('Remove the warranty.', mcp, model.call)

    expect(result.steps).toEqual([{ tool: 'remove_file', input: { file: 'warranty.pdf' }, isError: true }])
    expect(model.requests[1].messages.at(-1).content[0]).toMatchObject({ is_error: true, content: 'remove_file is not offered to this loop.' })
    const session = await page(w, '/api/session', demo.key)
    expect(session.body.files.map((file: { name: string }) => file.name)).toEqual(['warranty.pdf'])
  })

  it('stops a model that keeps searching', async () => {
    const { mcp } = await signedIn()
    const model = scripted(Array.from({ length: MAX_TURNS }, (_, i) => search(`s${i}`, 'warranty')))

    const result = await searchLoop('What does the warranty cover?', mcp, model.call)

    expect(result.turns).toBe(MAX_TURNS)
    expect(result.answer).toBe(`Stopped after ${MAX_TURNS} model calls without an answer.`)
    expect(model.requests).toHaveLength(MAX_TURNS)
  })
})
