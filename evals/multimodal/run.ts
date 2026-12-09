// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The multi-modal eval: asks every case in evals/multimodal/cases.jsonl three times, over the same
// 40 pages of the Apollo LM handbook, and scores each:
//
//   text-only    the archive's OCR text of each page, and no pictures: the baseline;
//   reading      the vision model's reading of each page (readings.json), and no pictures;
//   multi-modal  the vision model's reading, and the page images of the given passages that come
//                from a diagram or a table.
//
// All three go through `askPages` (demo/src/multimodal.ts): the pipeline's own BM25 and bge-m3
// vector search fused by rank, the Haiku rerank, widen, the Sonnet answer and the check of every
// sentence. Two things vary: the pages' text (OCR or the vision model's reading) and whether page
// images go with the passages. Text-only to reading changes the text alone; reading to
// multi-modal changes the pictures alone; so each step's difference is the work of one of them.
//
//   npm run eval:multimodal -- --label baseline [--only mm-01,tx-02] [--budget 2]
//
// Spend is capped: --budget dollars a run (at most 4), and $10 across every run in
// evals/runs/multimodal-ledger.json. A run that reaches either cap stops; the cases not reached
// are recorded as not run, never as passes. The ingest's vision calls are not counted here: the
// readings are cached, so a run makes none.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { ANSWER_MODEL, RERANK_MODEL, claudeFor, claudeStreamFor, type Embed, type Image } from '../../demo/src/models'
import { askPages, indexPages, passagePages, pictured, readingText, type Page, type PageAnswer, type PageIndex, type PageReading } from '../../demo/src/multimodal'
import type { Chunk } from '../../demo/src/retrieval'
import { usageOfStream } from '../trace'
import { factsMet, passes } from './score'

// Spend caps in dollars: one run's ceiling (--budget may lower it, never raise it), and the ceiling across this eval's ledger.
// Three modes of 24 cases cost about $2 a run.
const RUN_CAP = 4
const TOTAL_CAP = 10

// $ per million tokens (input, output), Anthropic's list prices. A page image costs input tokens like text.
const PRICES: Record<string, [number, number]> = { [ANSWER_MODEL]: [2, 10], [RERANK_MODEL]: [0.1, 0.5] }

const CORPUS = 'evals/corpus/apollo-lm'
const FILE = 'apollo-lm-handbook'
const PORT = 8863

/** One golden-set case, as evals/README.md describes the format, plus the page kind it tests. */
interface Case {
  id: string
  category: 'diagram' | 'table' | 'text'
  question: string
  required_facts: { fact: string; match: string[] }[]
  sources: { file: string; page: number; evidence: string }[]
}

// `--flag value` pairs.
const args: Record<string, string> = {}
process.argv.slice(2).forEach((arg, i, all) => {
  if (arg.startsWith('--')) args[arg.slice(2)] = all[i + 1]
})
const label = args.label ?? 'run'
const budget = Math.min(Number(args.budget ?? RUN_CAP), RUN_CAP)
if (!(budget > 0)) throw new Error(`--budget must be a number of dollars up to ${RUN_CAP}`)
const only = args.only ? new Set(args.only.split(',')) : null

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is needed (for example from evals/.dev.vars).')
  process.exit(1)
}

// The ledger of this eval's runs; no run starts once its total cap is reached.
const ledgerPath = 'evals/runs/multimodal-ledger.json'
const ledger: { total_usd: number; runs: { id: string; usd: number }[] } = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, 'utf8')) : { total_usd: 0, runs: [] }
if (ledger.total_usd >= TOTAL_CAP) {
  console.error(`The multi-modal eval budget is spent: $${ledger.total_usd.toFixed(2)} of $${TOTAL_CAP}.`)
  process.exit(1)
}

// ---- The corpus, both ways ----

const pages = JSON.parse(readFileSync(`${CORPUS}/pages.json`, 'utf8')) as { n: number; kind: string; image: string }[]
const readings = (JSON.parse(readFileSync(`${CORPUS}/readings.json`, 'utf8')) as { pages: Record<string, { reading: PageReading }> }).pages
const ocr = JSON.parse(readFileSync(`${CORPUS}/ocr.json`, 'utf8')) as Record<string, string>

// Text-only: each page's OCR text, no image.
const textPages: Page[] = pages.map((page) => ({ file: FILE, page: page.n, text: ocr[page.n] }))

// Multi-modal: each page's reading as text, and its image when it holds a diagram or a table.
const visionPages: Page[] = pages.map((page) => {
  const reading = readings[page.n].reading
  return { file: FILE, page: page.n, text: readingText(reading), ...(pictured(reading) ? { image: page.image } : {}) }
})

// Reading: the same pages with the image reference left out (the rest syntax keeps every field
// but `image`), so their chunks carry no image and `picturesFor` finds none to send.
const readingPages: Page[] = visionPages.map(({ image: _image, ...page }) => page)

/** The three modes, in the order they are asked and reported, each with the name the tables show. */
const MODES = ['text', 'reading', 'multimodal'] as const
type Mode = (typeof MODES)[number]
const MODE_NAMES: Record<Mode, string> = { text: 'text-only (OCR)', reading: 'reading, no pictures', multimodal: 'multi-modal' }

// A page image's bytes, for the answer call.
const image = async (ref: string): Promise<Image> => ({ mediaType: 'image/jpeg', data: readFileSync(`${CORPUS}/${ref}`).toString('base64') })

// ---- Tracing: every Anthropic call's model and tokens, read from the responses on the way past ----

interface Call {
  model: string
  input_tokens: number
  output_tokens: number
  stop_reason: string | null
  error?: string
}
const calls: Call[] = []
// The streamed replies whose usage is still being read; each ask waits for them before it is costed.
const usageReads: Promise<void>[] = []
const realFetch = globalThis.fetch
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const response = await realFetch(input, init)
  if (!url.startsWith('https://api.anthropic.com/')) return response
  const model = (JSON.parse(String(init?.body ?? '{}')) as { model: string }).model

  // A streamed reply's usage is in its events; the clone is read to its end beside the caller's
  // copy, and the promise of that read is kept in `usageReads` so the ask can wait for it.
  if ((response.headers.get('content-type') ?? '').includes('text/event-stream')) {
    const read = response.clone().text().then((body) => {
      const usage = usageOfStream(body)
      calls.push({ model, input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, stop_reason: usage.stop_reason, ...(usage.error ? { error: usage.error } : {}) })
    }, (error) => {
      calls.push({ model, input_tokens: 0, output_tokens: 0, stop_reason: null, error: String(error) })
    })
    usageReads.push(read)
    return response
  }

  // A JSON reply (the reranker) carries its usage in the body.
  const body = (await response.clone().json().catch(() => ({}))) as { usage?: { input_tokens?: number; output_tokens?: number }; stop_reason?: string; error?: { message?: string } }
  calls.push({ model, input_tokens: body.usage?.input_tokens ?? 0, output_tokens: body.usage?.output_tokens ?? 0, stop_reason: body.stop_reason ?? null, ...(response.ok ? {} : { error: `${response.status} ${body.error?.message ?? ''}` }) })
  return response
}
const cost = (some: Call[]) => some.reduce((sum, c) => sum + ((PRICES[c.model]?.[0] ?? 0) * c.input_tokens + (PRICES[c.model]?.[1] ?? 0) * c.output_tokens) / 1e6, 0)

// ---- The embedding Worker: bge-m3, as the demo embeds ----

const worker = spawn('npx', ['wrangler', 'dev', '-c', 'evals/multimodal/wrangler.toml', '--port', String(PORT), '--inspector-port', '9363'], { stdio: ['ignore', 'pipe', 'pipe'] })
const log: string[] = []
worker.stdout.on('data', (d) => log.push(String(d)))
worker.stderr.on('data', (d) => log.push(String(d)))
process.on('exit', () => worker.kill('SIGTERM'))

const embed: Embed = async (texts) => {
  const response = await realFetch(`http://localhost:${PORT}/embed`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts }) })
  if (!response.ok) throw new Error(`embed ${response.status}: ${await response.text()}`)
  return response.json()
}

// Wait for it: the first embedding that comes back means it is serving.
for (let i = 0; ; i++) {
  if (i > 120) throw new Error(`the embedding Worker did not start:\n${log.join('')}`)
  if (await embed(['ready']).then(() => true, () => false)) break
  await new Promise((r) => setTimeout(r, 1000))
}

// The three indexes, each embedded once. Reading and multi-modal hold the same texts, so their
// chunks and vectors are the same; only the image references differ.
const indexes: Record<Mode, PageIndex> = { text: await indexPages(textPages, embed), reading: await indexPages(readingPages, embed), multimodal: await indexPages(visionPages, embed) }
console.log(`indexed: text-only ${indexes.text.chunks.length} chunks, reading ${indexes.reading.chunks.length}, multi-modal ${indexes.multimodal.chunks.length}`)

// ---- The run ----

const cases = readFileSync('evals/multimodal/cases.jsonl', 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case).filter((c) => only === null || only.has(c.id))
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

/**
 * One case in one mode, scored (score.ts): each fact met when one of its match terms is in the
 * shown answer as a whole term, and a pass only when every fact is met and a cited passage holds
 * the case's page. `facts_met` records the facts alone, so a right answer cited to another page
 * shows as facts met but not passed.
 */
function score(c: Case, mode: string, asked: PageAnswer, usd: number) {
  const facts = factsMet(asked.answer, c.required_facts)
  const page = c.sources[0].page
  // Whether any of these passages holds the case's page: each passage's own list of pages
  // (`passagePages`), so a widened passage counts only for pages whose text is in it.
  const has = (chunks: Chunk[]) => chunks.some((chunk) => passagePages(chunk).includes(page))
  const pageCited = has(asked.cited)
  return {
    id: c.id, mode, category: c.category, question: c.question,
    status: passes(asked.answer, facts, pageCited) ? 'pass' : 'fail',
    facts_met: asked.answer !== '' && facts.every((f) => f.met),
    answer: asked.answer, refused: asked.refused, raw: asked.raw,
    facts,
    // Where the expected page got to: the reranker's pool, the passages given, the citations; and
    // whether its picture was sent, read from each picture's own page (the page its image shows).
    page_in_pool: has(asked.pool), page_in_context: has(asked.given), page_cited: pageCited, picture_sent: asked.pictures.some((p) => p.page === page),
    pictures: asked.pictures.map((p) => p.page), cited: asked.cited.map((chunk) => chunk.id), usd,
  }
}

const results: ReturnType<typeof score>[] = []
const notRun: { id: string; mode: string }[] = []
for (const c of cases) {
  for (const mode of MODES) {
    if (spent >= budget || startTotal + spent >= TOTAL_CAP) {
      notRun.push({ id: c.id, mode })
      continue
    }
    const before = calls.length
    const asked = await askPages(c.question, indexes[mode], { claude: claudeFor(process.env.ANTHROPIC_API_KEY), stream: claudeStreamFor(process.env.ANTHROPIC_API_KEY), embed, image })
    // The streamed call's usage lands once its clone has been read: wait for every read this ask
    // started. An ask with an empty pool made no streamed call, and there is nothing to wait for.
    await Promise.all(usageReads.splice(0))
    const usd = cost(calls.slice(before))
    spent += usd
    saveLedger()
    const r = score(c, mode, asked, usd)
    results.push(r)
    console.log(`${c.id.padEnd(6)} ${mode.padEnd(10)} ${r.status.padEnd(4)} facts ${r.facts.filter((f) => f.met).length}/${r.facts.length} ${r.page_cited ? 'cited' : r.page_in_context ? 'in context' : r.page_in_pool ? 'in pool' : 'missed'}${r.refused ? ` (${r.refused})` : ''}  $${usd.toFixed(4)}`)
  }
}
worker.kill('SIGTERM')

// ---- The results ----

const dir = `evals/runs/${runId}`
mkdirSync(dir, { recursive: true })
const errors = calls.filter((c) => c.error || c.stop_reason === 'max_tokens')

// Pass counts by mode and page kind: the table the README shows.
const kinds = ['diagram', 'table', 'text'] as const
const tally = (mode: string, kind?: string) => {
  const some = results.filter((r) => r.mode === mode && (kind === undefined || r.category === kind))
  return `${some.filter((r) => r.status === 'pass').length}/${some.length}`
}
const share = (mode: string, key: 'facts_met' | 'page_cited' | 'page_in_context') => {
  const some = results.filter((r) => r.mode === mode)
  return `${some.filter((r) => r[key]).length}/${some.length}`
}
const lines = [
  `# Multi-modal eval: ${runId}`,
  '',
  `${cases.length} cases, each asked three ways: text-only (OCR), reading (the vision model's reading, no pictures) and multi-modal (the reading and the pictures). Spend $${spent.toFixed(2)} (cap $${budget}); ledger total $${(startTotal + spent).toFixed(2)} of $${TOTAL_CAP}.`,
  `Models: answer ${ANSWER_MODEL}, rerank ${RERANK_MODEL}, embeddings bge-m3; readings by the vision model in readings.json.`,
  notRun.length > 0 ? `Not run (budget): ${notRun.map((x) => `${x.id} ${x.mode}`).join(', ')}.` : 'Every case ran in all three modes.',
  errors.length > 0 ? `Model errors or cut-off replies: ${errors.map((e) => `${e.model} ${e.error ?? e.stop_reason}`).join('; ')}.` : 'No model errors.',
  '',
  'A pass is every fact stated (as a whole term, score.ts) and the case\'s page cited. "Facts stated" counts the facts alone, whatever page was cited.',
  '',
  '| mode | diagram | table | text (controls) | all | facts stated | source page in context | source page cited |',
  '|---|---|---|---|---|---|---|---|',
  ...MODES.map((mode) => `| ${MODE_NAMES[mode]} | ${kinds.map((kind) => tally(mode, kind)).join(' | ')} | ${tally(mode)} | ${share(mode, 'facts_met')} | ${share(mode, 'page_in_context')} | ${share(mode, 'page_cited')} |`),
  '',
  '| case | kind | text-only | reading | multi-modal | pictures sent (multi-modal) | own page\'s picture sent |',
  '|---|---|---|---|---|---|---|',
  ...cases.map((c) => {
    const one = (mode: string) => {
      const r = results.find((x) => x.id === c.id && x.mode === mode)
      return r === undefined ? 'not run' : `${r.status}${r.refused ? ` (${r.refused})` : ''}`
    }
    const mm = results.find((x) => x.id === c.id && x.mode === 'multimodal')
    return `| ${c.id} | ${c.category} | ${one('text')} | ${one('reading')} | ${one('multimodal')} | ${mm?.pictures.map((p) => `n${p}`).join(', ') ?? ''} | ${mm === undefined ? '' : mm.picture_sent ? 'yes' : 'no'} |`
  }),
  '',
  '## Answers',
  '',
  ...results.flatMap((r) => [`**${r.id} ${r.mode}** (${r.status}): ${r.question}`, '', r.answer === '' ? `_nothing shown${r.refused ? `: ${r.refused}` : ''}_` : r.answer.split('\n').map((line) => `> ${line}`).join('\n'), '']),
]
writeFileSync(`${dir}/results.md`, lines.join('\n') + '\n')
writeFileSync(`${dir}/results.json`, JSON.stringify({ run: runId, spent_usd: Number(spent.toFixed(4)), not_run: notRun, results }, null, 2) + '\n')
console.log(`\n${dir}/results.md\n${MODES.map((mode) => `${MODE_NAMES[mode]} ${tally(mode)}`).join(', ')}, $${spent.toFixed(2)}`)
process.exit(0)
