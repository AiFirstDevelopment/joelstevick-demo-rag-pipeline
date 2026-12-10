// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Ask your own question of the Apollo LM handbook, through the same pipeline the evals measure:
//
//   npm run ask -- "What is the descent engine's maximum thrust?" [--mode text|reading|multimodal|agentic] [--all]
//
// The single-shot modes go through `askPages` (demo/src/multimodal.ts) and agentic through `agenticSearch`
// (demo/src/agentic.ts), over the corpus, the bge-m3 embeddings and the trace the evals use (evals/apollo.ts).
// What it prints is evals/ask/format.ts. Spend is capped: $2 across every ask in evals/runs/ask-ledger.json
// (gitignored: each copy of the repository keeps its own); an ask starts only while the ledger is under the cap.
import Anthropic from '@anthropic-ai/sdk'
import { readFileSync } from 'node:fs'
import { agenticSearch, AGENT_MODEL } from '../../demo/src/agentic'
import { claudeFor, claudeStreamFor } from '../../demo/src/models'
import { locateParts } from '../../demo/src/locate'
import { askPages, indexPages, passagePages, type PageIndex } from '../../demo/src/multimodal'
import { apolloPages, ledgerRun, pageImage, priced, readLedger, startEmbedder, traceAnthropic } from '../apollo'
import { formatResult, formatSpend, parseAskArgs, USAGE, type AskArgs, type AskResult, type Mode } from './format'
import { jpegSize, pageFile } from './page'
import { drawHighlight, inlineImage } from './show'

const TOTAL_CAP = 2
const PORT = 8865
const ledgerPath = 'evals/runs/ask-ledger.json'

let args: AskArgs
try {
  args = parseAskArgs(process.argv.slice(2))
} catch (error) {
  console.error(`${(error as Error).message}\n\n${USAGE}`)
  process.exit(2)
}

const apiKey = process.env.ANTHROPIC_API_KEY
if (!apiKey) {
  console.error('ANTHROPIC_API_KEY is needed (for example: set -a; . evals/.dev.vars; set +a).')
  process.exit(1)
}

const ledger = readLedger(ledgerPath)
if (ledger.total_usd >= TOTAL_CAP) {
  console.error(`The ask budget is spent: $${ledger.total_usd.toFixed(2)} of $${TOTAL_CAP}. Raise TOTAL_CAP in evals/ask/ask.ts or clear ${ledgerPath}.`)
  process.exit(1)
}

const trace = traceAnthropic()
// The agent's calls go through the SDK with the unwrapped fetch; their usage comes back in `AgentAnswer.usage`.
const client = new Anthropic({ apiKey, fetch: trace.realFetch, maxRetries: 2, timeout: 120_000 })

console.error('Starting the embedding Worker (bge-m3) and indexing the 40 pages...')
const { embed, stop } = await startEmbedder(PORT, trace.realFetch)
const pages = apolloPages()
// Only the indexes the asked modes need: agentic reads the reading, as the agentic eval does.
const indexes: Partial<Record<Mode, PageIndex>> = {}
const indexFor = async (mode: Mode) => (indexes[mode] ??= await indexPages(pages[mode === 'agentic' ? 'reading' : mode], embed))

const startTotal = ledger.total_usd
const record = ledgerRun(ledgerPath, ledger, `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${args.modes.join('+')}`)
let spent = 0

for (const mode of args.modes) {
  if (startTotal + spent >= TOTAL_CAP) {
    console.log(`\n(${mode} not asked: the ask budget of $${TOTAL_CAP} is reached)`)
    continue
  }
  const index = await indexFor(mode)
  const before = trace.calls.length
  const started = Date.now()
  let result: AskResult
  if (mode === 'agentic') {
    const agent = await agenticSearch(args.question, index, { create: (params) => client.messages.create(params), claude: claudeFor(apiKey), embed })
    const usd = trace.costSince(before) + priced(AGENT_MODEL, agent.usage.input_tokens, agent.usage.output_tokens)
    result = {
      mode, answer: agent.answer, refused: agent.refused, raw: agent.raw, shownCount: agent.shown.length, given: agent.seen, cited: agent.cited, pictures: [],
      agent: { steps: agent.steps, toolCalls: agent.toolCalls, stopped: agent.stopped, trace: agent.trace }, latencyMs: Date.now() - started, usd,
    }
  } else {
    const asked = await askPages(args.question, index, { claude: claudeFor(apiKey), stream: claudeStreamFor(apiKey), embed, image: pageImage })
    await trace.settle()
    result = {
      mode, answer: asked.answer, refused: asked.refused, raw: asked.raw, shownCount: asked.shown.length, given: asked.given, cited: asked.cited,
      pictures: asked.pictures.map((p) => p.page), latencyMs: Date.now() - started, usd: trace.costSince(before),
    }
  }
  spent += result.usd
  record(spent)
  console.log(`\n${formatResult(result)}`)
  // The first page the answer cites, with the parts it names boxed.
  spent += await show(result)
  record(spent)
}
stop()
console.log(`\n${formatSpend(spent, startTotal + spent, TOTAL_CAP)}`)
process.exit(0)

/** One vision call returns boxes around the parts the answer names on the first page it cites; ImageMagick draws them. */
async function show(result: AskResult): Promise<number> {
  if (result.cited.length === 0) return 0
  const page = passagePages(result.cited[0])[0]
  const bytes = readFileSync(pageFile(page))
  const size = jpegSize(bytes)
  const before = trace.calls.length
  const boxes = await locateParts(
    claudeFor(apiKey),
    { image: { mediaType: 'image/jpeg', data: bytes.toString('base64') }, label: `Page ${page} of the handbook`, ...size },
    args.question,
    result.answer,
  )
  await trace.settle()
  const { full, zoom } = drawHighlight(page, size, boxes, `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${result.mode}`)
  const picture = zoom ?? full
  console.log(`\nPage ${page}: ${boxes.map((b) => b.label).join('; ')}`)
  console.log(inlineImage(picture, 60) ?? picture)
  return trace.costSince(before)
}
