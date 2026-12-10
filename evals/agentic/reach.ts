// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Does one search on a question reach a page? For each case of a draft set whose `link` names two pages (A, where the
// linking term is, and B, which the question names only indirectly), this runs the single-shot ask's own retrieval on
// the question's words, as `askPages` does (demo/src/multimodal.ts): the nearest chunks by meaning fused with BM25, the
// Haiku rerank, then widen. It stops there, before the answer: what it reports is whether page B is among the
// passages single-shot would be given, and where page B's best chunk ranks in the pool of 48 and in BM25 alone.
// The dependent-hops set (dependent.jsonl) keeps only the cases where page B is not given.
//
//   npx tsx evals/agentic/reach.ts <draft.jsonl> <out.json>
//
// It costs one Haiku rerank a case (about 16,000 input tokens, $0.002), printed at the end.
import { readFileSync, writeFileSync } from 'node:fs'
import { claudeFor, rerank } from '../../demo/src/models'
import { POOL, indexPages, nearest, passagePages } from '../../demo/src/multimodal'
import { bm25, fuseKeywordAndVector } from '../../demo/src/retrieval'
import { widen } from '../../demo/src/widen'
import { apolloPages, startEmbedder, traceAnthropic } from '../apollo'

const [draft, out] = process.argv.slice(2)
const apiKey = process.env.ANTHROPIC_API_KEY
if (!draft || !out || !apiKey) {
  console.error('usage: npx tsx evals/agentic/reach.ts <draft.jsonl> <out.json> (ANTHROPIC_API_KEY set)')
  process.exit(2)
}

interface Draft { id: string; kind: string; question: string; link?: { page_a: number; page_b: number; term: string } }
const cases = readFileSync(draft, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Draft)

const trace = traceAnthropic()
const { embed, stop } = await startEmbedder(8866, trace.realFetch)
const index = await indexPages(apolloPages().reading, embed)

const rows = []
for (const c of cases) {
  if (c.link === undefined) continue
  const [values] = await embed([c.question])
  const pool = fuseKeywordAndVector(index.chunks, c.question, POOL, nearest(index, values, POOL))
  const given = widen(await rerank(claudeFor(apiKey), c.question, pool), index.chunks)
  const givenPages = [...new Set(given.flatMap(passagePages))].sort((a, b) => a - b)
  const rankIn = (list: { page: number }[], page: number) => list.findIndex((chunk) => chunk.page === page) + 1 || null
  const row = {
    id: c.id, page_a: c.link.page_a, page_b: c.link.page_b, given_pages: givenPages,
    a_given: givenPages.includes(c.link.page_a), b_given: givenPages.includes(c.link.page_b),
    b_rank_in_pool: rankIn(pool, c.link.page_b), b_rank_in_bm25: rankIn(bm25(index.chunks, c.question, index.chunks.length), c.link.page_b),
    pool_top: pool.slice(0, 8).map((chunk) => chunk.id),
  }
  rows.push(row)
  console.log(`${c.id}  B ${c.link.page_b} ${row.b_given ? 'GIVEN' : 'not given'}  (pool rank ${row.b_rank_in_pool ?? '-'}, bm25 rank ${row.b_rank_in_bm25 ?? '-'})  A ${c.link.page_a} ${row.a_given ? 'given' : 'not given'}  given: ${givenPages.join(', ')}`)
}
stop()
await trace.settle()
const usd = trace.costSince(0)
writeFileSync(out, JSON.stringify({ draft, usd: Number(usd.toFixed(4)), rows }, null, 2) + '\n')
console.log(`\n${rows.filter((r) => !r.b_given).length} of ${rows.length} cases: page B not given. $${usd.toFixed(4)}`)
process.exit(0)
