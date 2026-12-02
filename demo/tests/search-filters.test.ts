// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Exercise 1, filters on search: search_documents narrowed to one file, a range of pages, or both, through the
// Worker's routes with scripted models, a local D1 and the whole OAuth flow (the helpers of mcp.test.ts).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { client, closeClients, connect, newDemo, upload, world, type World } from './mcp-support'

let w: World
beforeEach(async () => { w = await world() })
afterEach(closeClients)

type Passage = { file: string; page: number; text: string; uri: string }
type Found = { passages: Passage[]; nextCursor?: string }

/** A demo with two six-page PDFs that use the same words, so only a filter tells their passages apart, and a client signed in to it. */
async function twoFiles() {
  const demo = await newDemo(w, 'fp_a')
  await upload(w, demo.key, 'handbook.pdf', Array.from({ length: 6 }, (_, i) => `Handbook page ${i + 1}. The deposit is refunded within ${i + 1} weeks.`))
  await upload(w, demo.key, 'policy.pdf', Array.from({ length: 6 }, (_, i) => `Policy page ${i + 1}. The deposit is refunded within ${i + 1} days.`))
  return client(w, (await connect(w, demo.key)).token)
}

const text = (result: { content?: unknown }) => ((result.content ?? []) as { type: string; text?: string }[]).map((item) => item.text ?? '').join('\n')

describe('filters on search', () => {
  it('no filter searches both files, as before', async () => {
    const mcp = await twoFiles()
    const found = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 10 } })).structuredContent as Found
    expect(new Set(found.passages.map((p) => p.file))).toEqual(new Set(['handbook.pdf', 'policy.pdf']))
  })

  it('file returns passages of that file only', async () => {
    const mcp = await twoFiles()
    const found = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 10, file: 'policy.pdf' } })).structuredContent as Found
    expect(found.passages.length).toBeGreaterThan(0)
    for (const passage of found.passages) expect(passage.file).toBe('policy.pdf')
  })

  it('from_page and to_page return passages inside that range only', async () => {
    const mcp = await twoFiles()
    const found = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 10, from_page: 2, to_page: 3 } })).structuredContent as Found
    expect(found.passages.length).toBeGreaterThan(0)
    for (const passage of found.passages) expect([2, 3]).toContain(passage.page)
  })

  it('file and pages together narrow to both', async () => {
    const mcp = await twoFiles()
    const found = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 10, file: 'handbook.pdf', from_page: 5 } })).structuredContent as Found
    expect(found.passages.map((p) => `${p.file} ${p.page}`).sort()).toEqual(['handbook.pdf 5', 'handbook.pdf 6'])
  })

  it('an unknown file is an error that names the files there are', async () => {
    const mcp = await twoFiles()
    const result = await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit', file: 'lease.pdf' } })
    expect(result.isError, text(result)).toBe(true)
    expect(text(result)).toBe('There is no file named lease.pdf. The files are: handbook.pdf, policy.pdf.')
  })

  it('from_page after to_page is an error', async () => {
    const mcp = await twoFiles()
    const result = await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit', from_page: 4, to_page: 2 } })
    expect(result.isError, text(result)).toBe(true)
    expect(text(result)).toBe('from_page (4) is after to_page (2).')
  })

  it('a cursor from a filtered search is refused by a search with other filters, and accepted by the same one', async () => {
    const mcp = await twoFiles()
    const first = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 2, file: 'policy.pdf' } })).structuredContent as Found
    expect(first.nextCursor).toBeTypeOf('string')

    // The same query without the filter: the cursor is not from this search.
    const other = await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 2, cursor: first.nextCursor } })
    expect(other.isError).toBe(true)
    expect(text(other)).toContain('That cursor is not from this search.')

    // The same query and filter: the next passages, still from that file.
    const next = (await mcp.callTool({ name: 'search_documents', arguments: { query: 'deposit refunded', limit: 2, file: 'policy.pdf', cursor: first.nextCursor } })).structuredContent as Found
    expect(next.passages.length).toBe(2)
    for (const passage of next.passages) expect(passage.file).toBe('policy.pdf')
  })
})
