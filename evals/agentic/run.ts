// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The agentic search eval: asks every case of a set two ways (--set original: evals/agentic/cases.jsonl, the 19
// cases the agent's rules were tuned on; --set heldout: evals/agentic/heldout.jsonl, 15 cases written blind and never
// used for tuning), over the same 40 pages of the
// Apollo LM handbook (the vision model's readings, no pictures), and scores each (score.ts):
//
//   single-shot  `askPages` (demo/src/multimodal.ts): one retrieval on the question, the Haiku rerank, widen,
//                one Sonnet answer: the pipeline's ordinary ask, the baseline;
//   agentic      `agenticSearch` (demo/src/agentic.ts): Sonnet with the search and read_page tools, as many
//                searches as it decides on within the caps, then its answer.
//
// Both answers are checked by the same code (check.ts) before they are scored, and both use the same index:
// the same chunks, the same bge-m3 vectors, the same BM25. What differs is who decides what to search for.
// Each agentic question's trace (every query it issued and every page it read) is kept in the run.
//
//   npm run eval:agentic -- --label <name> [--set heldout] [--only ag-01,ct-02] [--budget 2]
//
// Spend is capped: --budget dollars a run (at most 3), and $10 across every run in evals/runs/agentic-ledger.json.
// A case is only started when what it may cost still fits (MOST_A_CASE); the cases not reached are recorded as
// not run, never as passes.
import Anthropic from '@anthropic-ai/sdk'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { AGENT_MODEL, agenticSearch, MAX_STEPS, MAX_TOOL_CALLS } from '../../demo/src/agentic'
import { ANSWER_MODEL, RERANK_MODEL, claudeFor, claudeStreamFor, type Embed, type Image } from '../../demo/src/models'
import { askPages, indexPages, passagePages, readingText, type Page, type PageReading } from '../../demo/src/multimodal'
import type { Chunk } from '../../demo/src/retrieval'
import { usageOfStream } from '../trace'
import { scoreCase, type Case } from './score'

// Spend caps in dollars: one run's ceiling (--budget may lower it, never raise it), and the ceiling across this eval's ledger.
const RUN_CAP = 3
const TOTAL_CAP = 10

// $ per million tokens (input, output), Anthropic's list prices as of 2026-12-09. The agent (AGENT_MODEL) is the answer model, Sonnet 5.5.
const PRICES: Record<string, [number, number]> = { [ANSWER_MODEL]: [2, 10], [RERANK_MODEL]: [0.1, 0.5] }

// What one case may cost at most, held back before it starts: the agentic loop's MAX_STEPS calls, each with up to
// about 25,000 input tokens (the rules, the question and every tool result so far) and its 4,096 output tokens,
// 8 × (25,000 × $2 + 4,096 × $10) / 1e6 = $0.73, its reranks (MAX_TOOL_CALLS × about 15,000 tokens of Haiku,
// $0.02), and the single-shot ask (about $0.05). A typical case costs far less; this keeps the cap a cap.
// It is an estimate, not a hard limit: very long tool results or the SDK's retries could pass it.
const MOST_A_CASE = 0.8

const CORPUS = 'evals/corpus/apollo-lm'
const FILE = 'apollo-lm-handbook'
const PORT = 8864

// `--flag value` pairs.
const args: Record<string, string> = {}
process.argv.slice(2).forEach((arg, i, all) => {
  if (arg.startsWith('--')) args[arg.slice(2)] = all[i + 1]
})
const label = args.label ?? 'run'
const budget = Math.min(Number(args.budget ?? RUN_CAP), RUN_CAP)
if (!(budget > 0)) throw new Error(`--budget must be a number of dollars up to ${RUN_CAP}`)
const only = args.only ? new Set(args.only.split(',')) : null
const SETS: Record<string, string> = { original: 'evals/agentic/cases.jsonl', heldout: 'evals/agentic/heldout.jsonl' }
const set = args.set ?? 'original'
if (!(set in SETS)) throw new Error(`--set must be one of ${Object.keys(SETS).join(', ')}`)

const apiKey = process.env.ANTHROPIC_API_KEY
if (!apiKey) {
  console.error('ANTHROPIC_API_KEY is needed (for example from evals/.dev.vars).')
  process.exit(1)
}

// The ledger of this eval's runs; no run starts once its total cap is reached.
const ledgerPath = 'evals/runs/agentic-ledger.json'
const ledger: { total_usd: number; runs: { id: string; usd: number }[] } = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, 'utf8')) : { total_usd: 0, runs: [] }
if (ledger.total_usd >= TOTAL_CAP) {
  console.error(`The agentic eval budget is spent: $${ledger.total_usd.toFixed(2)} of $${TOTAL_CAP}.`)
  process.exit(1)
}

// ---- The corpus: each page's reading as text, no pictures, the same for both modes ----

const pageList = JSON.parse(readFileSync(`${CORPUS}/pages.json`, 'utf8')) as { n: number }[]
const readings = (JSON.parse(readFileSync(`${CORPUS}/readings.json`, 'utf8')) as { pages: Record<string, { reading: PageReading }> }).pages
const pages: Page[] = pageList.map((page) => ({ file: FILE, page: page.n, text: readingText(readings[page.n].reading) }))

// ---- Tracing the reranker's and the single-shot answer's calls, as the multi-modal eval does ----

interface Call {
  model: string
  input_tokens: number
  output_tokens: number
}
const calls: Call[] = []
const usageReads: Promise<void>[] = []
const realFetch = globalThis.fetch
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const response = await realFetch(input, init)
  if (!url.startsWith('https://api.anthropic.com/')) return response
  const model = (JSON.parse(String(init?.body ?? '{}')) as { model: string }).model
  // A streamed reply (the single-shot answer) carries its usage in its events: read a clone to its end.
  if ((response.headers.get('content-type') ?? '').includes('text/event-stream')) {
    usageReads.push(response.clone().text().then((body) => {
      const usage = usageOfStream(body)
      calls.push({ model, input_tokens: usage.input_tokens, output_tokens: usage.output_tokens })
    }, () => {
      calls.push({ model, input_tokens: 0, output_tokens: 0 })
    }))
    return response
  }
  // A JSON reply (the reranker) carries it in the body.
  const body = (await response.clone().json().catch(() => ({}))) as { usage?: { input_tokens?: number; output_tokens?: number } }
  calls.push({ model, input_tokens: body.usage?.input_tokens ?? 0, output_tokens: body.usage?.output_tokens ?? 0 })
  return response
}
const priced = (model: string, input: number, output: number) => ((PRICES[model]?.[0] ?? 0) * input + (PRICES[model]?.[1] ?? 0) * output) / 1e6
const cost = (some: Call[]) => some.reduce((sum, c) => sum + priced(c.model, c.input_tokens, c.output_tokens), 0)

// The agent's calls go through the official SDK, with the unwrapped fetch: their usage is read from each
// response (`AgentAnswer.usage`), so the wrapper above must not count them a second time.
const client = new Anthropic({ apiKey, fetch: realFetch, maxRetries: 2, timeout: 120_000 })

// ---- The embedding Worker (bge-m3), the multi-modal eval's own ----

const worker = spawn('npx', ['wrangler', 'dev', '-c', 'evals/multimodal/wrangler.toml', '--port', String(PORT), '--inspector-port', '9364'], { stdio: ['ignore', 'pipe', 'pipe'] })
const log: string[] = []
worker.stdout.on('data', (d) => log.push(String(d)))
worker.stderr.on('data', (d) => log.push(String(d)))
process.on('exit', () => worker.kill('SIGTERM'))

const embed: Embed = async (texts) => {
  const response = await realFetch(`http://localhost:${PORT}/embed`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts }) })
  if (!response.ok) throw new Error(`embed ${response.status}: ${await response.text()}`)
  return response.json()
}
for (let i = 0; ; i++) {
  if (i > 120) throw new Error(`the embedding Worker did not start:\n${log.join('')}`)
  if (await embed(['ready']).then(() => true, () => false)) break
  await new Promise((r) => setTimeout(r, 1000))
}

const index = await indexPages(pages, embed)
console.log(`indexed: ${index.chunks.length} chunks`)

// No page images in either mode: `image` is never called.
const image = async (): Promise<Image> => {
  throw new Error('no pictures in this eval')
}

// ---- The run ----

const cases = readFileSync(SETS[set], 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case).filter((c) => only === null || only.has(c.id))
const runId = `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${label}`
const runEntry = { id: runId, usd: 0 }
ledger.runs.push(runEntry)
const startTotal = ledger.total_usd
let spent = 0
const saveLedger = () => {
  runEntry.usd = Number(spent.toFixed(4))
  ledger.total_usd = Number((startTotal + spent).toFixed(4))
  writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + '\n')
}

/** The pages the cited passages hold, each once, in order: a widened passage counts for each page in it. */
const pagesOf = (cited: Chunk[]) => [...new Set(cited.flatMap(passagePages))].sort((a, b) => a - b)
/** Each shown unit with the pages it cites, for scoring each fact against the sentence that states it. */
const unitsOf = (shown: { text: string; cited: Chunk[] }[]) => shown.map((unit) => ({ text: unit.text, pages: pagesOf(unit.cited) }))

const results: Record<string, unknown>[] = []
const notRun: string[] = []
for (const c of cases) {
  if (spent + MOST_A_CASE > budget || startTotal + spent + MOST_A_CASE > TOTAL_CAP) {
    notRun.push(c.id)
    continue
  }

  // Single-shot: one retrieval on the question, one answer.
  let before = calls.length
  let started = Date.now()
  const single = await askPages(c.question, index, { claude: claudeFor(apiKey), stream: claudeStreamFor(apiKey), embed, image })
  await Promise.all(usageReads.splice(0))
  const singleMs = Date.now() - started
  const singleUsd = cost(calls.slice(before))
  const singleCited = pagesOf(single.cited)
  results.push({
    id: c.id, kind: c.kind, mode: 'single-shot', question: c.question, ...scoreCase(c, single.answer, singleCited, unitsOf(single.shown)),
    answer: single.answer, refused: single.refused, raw: single.raw, cited_pages: singleCited, steps: 1, tool_calls: 0, latency_ms: singleMs, usd: Number(singleUsd.toFixed(4)),
  })

  // Agentic: the loop, its reranks traced by the fetch wrapper and its own calls by their usage.
  before = calls.length
  started = Date.now()
  const agent = await agenticSearch(c.question, index, { create: (params) => client.messages.create(params), claude: claudeFor(apiKey), embed })
  const agentMs = Date.now() - started
  const agentUsd = cost(calls.slice(before)) + priced(AGENT_MODEL, agent.usage.input_tokens, agent.usage.output_tokens)
  const agentCited = pagesOf(agent.cited)
  results.push({
    id: c.id, kind: c.kind, mode: 'agentic', question: c.question, ...scoreCase(c, agent.answer, agentCited, unitsOf(agent.shown)),
    answer: agent.answer, refused: agent.refused, cited_pages: agentCited, steps: agent.steps, tool_calls: agent.toolCalls, stopped: agent.stopped, stop_reason: agent.stopReason,
    latency_ms: agentMs, usd: Number(agentUsd.toFixed(4)), usage: agent.usage, raw: agent.raw, trace: agent.trace,
  })

  spent += singleUsd + agentUsd
  saveLedger()
  const line = (r: Record<string, unknown>) => `${String(r.pass ? 'pass' : 'fail').padEnd(4)} pages ${JSON.stringify(r.cited_pages)}`
  console.log(`${c.id.padEnd(6)} single ${line(results[results.length - 2])}  agentic ${line(results[results.length - 1])} ${agent.steps} steps ${agent.toolCalls} calls $${(singleUsd + agentUsd).toFixed(3)}`)
}
worker.kill('SIGTERM')

// ---- The results ----

type Row = { id: string; kind: string; mode: string; pass: boolean; factsStated: boolean; allPagesCited: boolean; cited_pages: number[]; steps: number; tool_calls: number; latency_ms: number; usd: number; answer: string; refused: string | null; question: string; stopped?: string; trace?: { step: number; tool: string; input: Record<string, unknown>; pages: number[]; error?: string }[] }
const rows = results as unknown as Row[]
const MODES = ['single-shot', 'agentic'] as const
const of = (mode: string, multi?: boolean) => rows.filter((r) => r.mode === mode && (multi === undefined || (r.kind !== 'control') === multi))
const count = (some: Row[], key: 'pass' | 'factsStated' | 'allPagesCited') => `${some.filter((r) => r[key]).length}/${some.length}`
const mean = (some: Row[], value: (r: Row) => number) => (some.length === 0 ? 0 : some.reduce((sum, r) => sum + value(r), 0) / some.length)

const dir = `evals/runs/${runId}`
mkdirSync(dir, { recursive: true })
const lines = [
  `# Agentic search eval: ${runId}`,
  '',
  `Set: ${set} (${SETS[set]}). ${cases.length} cases (${cases.filter((c) => c.kind !== 'control').length} needing two or more pages, ${cases.filter((c) => c.kind === 'control').length} single-page controls), each asked single-shot and agentic. Spend $${spent.toFixed(2)} (cap $${budget}); ledger total $${(startTotal + spent).toFixed(2)} of $${TOTAL_CAP}.`,
  `Models: agent and answer ${AGENT_MODEL}, rerank ${RERANK_MODEL}, embeddings bge-m3. Caps: ${MAX_STEPS} model calls and ${MAX_TOOL_CALLS} tool calls a question.`,
  notRun.length > 0 ? `Not run (budget): ${notRun.join(', ')}.` : 'Every case ran in both modes.',
  '',
  'A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.',
  '',
  '| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  ...MODES.map((mode) => {
    const all = of(mode)
    return `| ${mode} | ${count(of(mode, true), 'pass')} | ${count(of(mode, false), 'pass')} | ${count(all, 'pass')} | ${count(all, 'factsStated')} | ${count(all, 'allPagesCited')} | ${mean(all, (r) => r.cited_pages.length).toFixed(1)} | ${mean(all, (r) => r.steps).toFixed(1)} | ${mean(all, (r) => r.tool_calls).toFixed(1)} | ${(mean(all, (r) => r.latency_ms) / 1000).toFixed(1)} s | $${mean(all, (r) => r.usd).toFixed(3)} |`
  }),
  '',
  '| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...cases.flatMap((c) => {
    const s = rows.find((r) => r.id === c.id && r.mode === 'single-shot')
    const a = rows.find((r) => r.id === c.id && r.mode === 'agentic')
    if (s === undefined || a === undefined) return [`| ${c.id} | ${c.kind} | not run | | not run | | | | | |`]
    const verdict = (r: Row) => (r.pass ? 'pass' : r.factsStated ? 'fail (a page not cited)' : `fail${r.refused ? ` (${r.refused})` : ''}`)
    return [`| ${c.id} | ${c.kind} | ${verdict(s)} | ${s.cited_pages.join(', ')} | ${verdict(a)} | ${a.cited_pages.join(', ')} | ${a.steps} | ${a.tool_calls} | ${(a.latency_ms / 1000).toFixed(1)} s | $${a.usd.toFixed(3)} |`]
  }),
  '',
  '## Agentic traces',
  '',
  ...rows.filter((r) => r.mode === 'agentic').flatMap((r) => [
    `**${r.id}** (${r.pass ? 'pass' : 'fail'}, ${r.stopped}): ${r.question}`,
    '',
    ...(r.trace ?? []).map((t) => `- step ${t.step}: ${t.tool}(${t.tool === 'search' ? JSON.stringify(t.input.query) : t.input.page}) -> ${t.error ? `error: ${t.error}` : `pages ${t.pages.join(', ') || 'none'}`}`),
    '',
    r.answer === '' ? `_nothing shown${r.refused ? `: ${r.refused}` : ''}_` : r.answer.split('\n').map((line) => `> ${line}`).join('\n'),
    '',
  ]),
  '## Single-shot answers',
  '',
  ...rows.filter((r) => r.mode === 'single-shot').flatMap((r) => [`**${r.id}** (${r.pass ? 'pass' : 'fail'}): ${r.question}`, '', r.answer === '' ? `_nothing shown${r.refused ? `: ${r.refused}` : ''}_` : r.answer.split('\n').map((line) => `> ${line}`).join('\n'), '']),
]
writeFileSync(`${dir}/results.md`, lines.join('\n') + '\n')
writeFileSync(`${dir}/results.json`, JSON.stringify({ run: runId, set, spent_usd: Number(spent.toFixed(4)), not_run: notRun, results }, null, 2) + '\n')
console.log(`\n${dir}/results.md\n${MODES.map((mode) => `${mode} ${count(of(mode), 'pass')}`).join(', ')}, $${spent.toFixed(2)}`)
process.exit(0)
