// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The setup the Apollo LM handbook's evals and `npm run ask` share: the 40 pages three ways (OCR text, the vision
// model's reading, the reading with its page images), the embedding Worker (bge-m3, as the demo embeds), a trace of
// every Anthropic call made through fetch with its tokens, the prices that turn tokens into dollars, and the ledger
// each keeps of what it has spent.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { ANSWER_MODEL, RERANK_MODEL, type Embed, type Image } from '../demo/src/models'
import { pictured, readingText, VISION_MODEL, type Page, type PageReading } from '../demo/src/multimodal'
import { usageOfStream } from './trace'

export const CORPUS = 'evals/corpus/apollo-lm'
export const FILE = 'apollo-lm-handbook'

// $ per million tokens (input, output), Anthropic's list prices as of 2026-12-09. A page image costs input tokens
// like text. The agent (agentic.ts AGENT_MODEL) is the answer model, Sonnet 5.5; the vision model (Opus 5.5, as
// evals/multimodal/ingest.ts prices it) is called only by `npm run ask`, to box the cited page (demo/src/locate.ts).
export const PRICES: Record<string, [number, number]> = { [ANSWER_MODEL]: [2, 10], [RERANK_MODEL]: [0.1, 0.5], [VISION_MODEL]: [4, 20] }
export const priced = (model: string, input: number, output: number) => ((PRICES[model]?.[0] ?? 0) * input + (PRICES[model]?.[1] ?? 0) * output) / 1e6

// ---- The corpus, three ways ----

/**
 * The handbook's pages as each mode reads them:
 *   text        each page's OCR text from the archive, no image: the baseline;
 *   reading     the vision model's reading of each page (readings.json), no image;
 *   multimodal  the same reading, and the page image when the page holds a diagram or a table.
 */
export function apolloPages(): { text: Page[]; reading: Page[]; multimodal: Page[] } {
  const pages = JSON.parse(readFileSync(`${CORPUS}/pages.json`, 'utf8')) as { n: number; image: string }[]
  const readings = (JSON.parse(readFileSync(`${CORPUS}/readings.json`, 'utf8')) as { pages: Record<string, { reading: PageReading }> }).pages
  const ocr = JSON.parse(readFileSync(`${CORPUS}/ocr.json`, 'utf8')) as Record<string, string>

  const text: Page[] = pages.map((page) => ({ file: FILE, page: page.n, text: ocr[page.n] }))
  const multimodal: Page[] = pages.map((page) => {
    const reading = readings[page.n].reading
    return { file: FILE, page: page.n, text: readingText(reading), ...(pictured(reading) ? { image: page.image } : {}) }
  })
  // The same pages with the image reference left out (the rest syntax keeps every field but `image`), so their
  // chunks carry no image and `picturesFor` finds none to send.
  const reading: Page[] = multimodal.map(({ image: _image, ...page }) => page)
  return { text, reading, multimodal }
}

/** A page image's bytes, for the answer call. */
export const pageImage = async (ref: string): Promise<Image> => ({ mediaType: 'image/jpeg', data: readFileSync(`${CORPUS}/${ref}`).toString('base64') })

// ---- Tracing: every Anthropic call's model and tokens, read from the responses on the way past ----

export interface Call {
  model: string
  input_tokens: number
  output_tokens: number
  stop_reason: string | null
  error?: string
}

/**
 * Wraps the global fetch so every call to api.anthropic.com is recorded in `calls`. A streamed reply's usage is in
 * its events: a clone is read to its end beside the caller's copy, and the promise of that read is kept in
 * `usageReads`, which a caller awaits (`settle`) before costing what it asked. A JSON reply (the reranker) carries
 * its usage in the body. `realFetch` is the unwrapped fetch, for calls that must not be counted here.
 */
export function traceAnthropic() {
  const calls: Call[] = []
  const usageReads: Promise<void>[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const response = await realFetch(input, init)
    if (!url.startsWith('https://api.anthropic.com/')) return response
    const model = (JSON.parse(String(init?.body ?? '{}')) as { model: string }).model

    if ((response.headers.get('content-type') ?? '').includes('text/event-stream')) {
      usageReads.push(response.clone().text().then((body) => {
        const usage = usageOfStream(body)
        calls.push({ model, input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, stop_reason: usage.stop_reason, ...(usage.error ? { error: usage.error } : {}) })
      }, (error) => {
        calls.push({ model, input_tokens: 0, output_tokens: 0, stop_reason: null, error: String(error) })
      }))
      return response
    }

    const body = (await response.clone().json().catch(() => ({}))) as { usage?: { input_tokens?: number; output_tokens?: number }; stop_reason?: string; error?: { message?: string } }
    calls.push({ model, input_tokens: body.usage?.input_tokens ?? 0, output_tokens: body.usage?.output_tokens ?? 0, stop_reason: body.stop_reason ?? null, ...(response.ok ? {} : { error: `${response.status} ${body.error?.message ?? ''}` }) })
    return response
  }
  return {
    calls,
    realFetch,
    /** Waits for every streamed reply's usage to be read. */
    settle: () => Promise.all(usageReads.splice(0)),
    /** The dollars of the calls recorded since `from` (an index into `calls`). */
    costSince: (from: number) => calls.slice(from).reduce((sum, c) => sum + priced(c.model, c.input_tokens, c.output_tokens), 0),
  }
}

// ---- The embedding Worker: bge-m3, as the demo embeds ----

/**
 * Starts evals/multimodal/wrangler.toml's Worker on `port` (Workers AI runs remote, so it needs wrangler login) and
 * waits until it embeds. Each caller has its own port, so an eval and an ask can run side by side.
 */
export async function startEmbedder(port: number, fetcher: typeof fetch = globalThis.fetch): Promise<{ embed: Embed; stop: () => void }> {
  const worker = spawn('npx', ['wrangler', 'dev', '-c', 'evals/multimodal/wrangler.toml', '--port', String(port), '--inspector-port', String(port + 500)], { stdio: ['ignore', 'pipe', 'pipe'] })
  const log: string[] = []
  worker.stdout.on('data', (d) => log.push(String(d)))
  worker.stderr.on('data', (d) => log.push(String(d)))
  const stop = () => worker.kill('SIGTERM')
  process.on('exit', stop)

  const embed: Embed = async (texts) => {
    const response = await fetcher(`http://localhost:${port}/embed`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts }) })
    if (!response.ok) throw new Error(`embed ${response.status}: ${await response.text()}`)
    return response.json()
  }

  // The first embedding that comes back means it is serving.
  for (let i = 0; ; i++) {
    if (i > 120) throw new Error(`the embedding Worker did not start:\n${log.join('')}`)
    if (await embed(['ready']).then(() => true, () => false)) break
    await new Promise((r) => setTimeout(r, 1000))
  }
  return { embed, stop }
}

// ---- The ledger: what every run has spent, so a total cap holds across runs ----

export interface Ledger {
  total_usd: number
  runs: { id: string; usd: number }[]
}

/** Reads a ledger, or starts an empty one. */
export const readLedger = (path: string): Ledger => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { total_usd: 0, runs: [] })

/**
 * Adds a run to the ledger and returns the function that records what it has spent so far, written to disk at
 * once, so a run stopped part way still counts what it spent.
 */
export function ledgerRun(path: string, ledger: Ledger, id: string): (spent: number) => void {
  const entry = { id, usd: 0 }
  ledger.runs.push(entry)
  const startTotal = ledger.total_usd
  return (spent) => {
    entry.usd = Number(spent.toFixed(4))
    ledger.total_usd = Number((startTotal + spent).toFixed(4))
    writeFileSync(path, JSON.stringify(ledger, null, 2) + '\n')
  }
}
