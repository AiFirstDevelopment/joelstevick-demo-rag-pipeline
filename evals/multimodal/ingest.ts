// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Multi-modal ingest: the vision model reads each page image of the corpus once, and its reading
// is cached in evals/corpus/apollo-lm/readings.json, which is committed. Re-runs, the eval and the
// tests read the cache and never call the model for a page already read.
//
//   ANTHROPIC_API_KEY=... npm run ingest:pages [-- --only 200,201]
//
// The call goes through the official Anthropic SDK (`@anthropic-ai/sdk`), wrapped as the
// pipeline's `Claude` (models.ts), so `readPage` in demo/src/multimodal.ts is the same code the
// tests script.
import Anthropic from '@anthropic-ai/sdk'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { readPage, VISION_MODEL, type PageReading } from '../../demo/src/multimodal'
import type { Claude } from '../../demo/src/models'

const CORPUS = 'evals/corpus/apollo-lm'
const CACHE = `${CORPUS}/readings.json`

// $ per million tokens (input, output) for the vision model, Anthropic's list price; the run stops before it passes CAP.
const PRICE = { input: 4, output: 20 }
const CAP = 4

// The most one page's call can cost, reserved before the call is made: the page image (at most
// 4,784 tokens, the model's image limit) and the instructions, call it 6,000 input tokens, and
// `readPage`'s 16,000 output tokens. 6,000 × $4 + 16,000 × $20 per million = $0.344.
const MOST_A_CALL = (6_000 * PRICE.input + 16_000 * PRICE.output) / 1e6

/** The cache: each page's reading by page index, with the tokens it cost. */
interface Cache {
  model: string
  pages: Record<string, { reading: PageReading; input_tokens: number; output_tokens: number }>
}

/** The pipeline's `Claude` on the SDK: one structured-output call, its pictures sent as base64 image blocks. */
function sdkClaude(client: Anthropic, usage: { input: number; output: number }): Claude {
  return async ({ model, system, user, schema, maxTokens, timeoutMs, images = [] }) => {
    const response = await client.messages.create(
      {
        model,
        max_tokens: maxTokens,
        system,
        messages: [
          {
            role: 'user',
            // Each picture after a line of text naming it, then the instruction: the shape `userContent` (models.ts) sends.
            content: [
              ...images.flatMap(({ label, image }) => [
                { type: 'text' as const, text: label },
                { type: 'image' as const, source: { type: 'base64' as const, media_type: image.mediaType, data: image.data } },
              ]),
              { type: 'text' as const, text: user },
            ],
          },
        ],
        // Structured output: the reply is JSON in the schema's shape.
        output_config: { format: { type: 'json_schema', schema } },
      },
      { timeout: timeoutMs },
    )
    usage.input += response.usage.input_tokens
    usage.output += response.usage.output_tokens
    if (response.stop_reason === 'max_tokens') throw new Error('the reading was cut off at max_tokens')
    const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
    return JSON.parse(text)
  }
}

// --only narrows the run to some page indexes.
const onlyArg = process.argv.indexOf('--only')
const only = onlyArg > 0 ? new Set(process.argv[onlyArg + 1].split(',').map(Number)) : null

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is needed.')
  process.exit(1)
}

const pages = (JSON.parse(readFileSync(`${CORPUS}/pages.json`, 'utf8')) as { n: number; image: string }[]).filter((page) => only === null || only.has(page.n))
const cache: Cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : { model: VISION_MODEL, pages: {} }

// The SDK reads ANTHROPIC_API_KEY from the environment; two retries on a rate limit or an overload.
const client = new Anthropic({ maxRetries: 2 })
const spent = () => (total.input * PRICE.input + total.output * PRICE.output) / 1e6
const total = { input: 0, output: 0 }
// Dollars held for calls under way: each worker adds MOST_A_CALL before its call and takes it off
// when the call's real tokens are in `total`.
let reserved = 0

// Four pages at a time, each written to the cache as soon as it is read, so a stopped run keeps what it paid for.
const todo = pages.filter((page) => cache.pages[page.n] === undefined)
console.log(`${todo.length} pages to read, ${pages.length - todo.length} cached`)
async function worker() {
  for (let page = todo.shift(); page !== undefined; page = todo.shift()) {
    // What is spent, what the other workers' calls under way may still cost, and this call's most:
    // only if all three fit under the cap is the call made. JavaScript runs one worker at a time
    // between awaits, so the check and the reservation happen together, before any other worker
    // can check.
    if (spent() + reserved + MOST_A_CALL > CAP) throw new Error(`the ingest cap of $${CAP} would be passed`)
    reserved += MOST_A_CALL
    const usage = { input: 0, output: 0 }
    const data = readFileSync(`${CORPUS}/${page.image}`).toString('base64')
    let reading: PageReading
    try {
      reading = await readPage(sdkClaude(client, usage), { mediaType: 'image/jpeg', data }, `Page ${page.n} of the Apollo Operations Handbook, Lunar Module, Volume I:`)
    } finally {
      // The call is over, read or failed: its real tokens replace the reservation.
      reserved -= MOST_A_CALL
      total.input += usage.input
      total.output += usage.output
    }
    cache.pages[page.n] = { reading, input_tokens: usage.input, output_tokens: usage.output }
    // Pages sorted by index, so the committed file's diff stays readable.
    cache.pages = Object.fromEntries(Object.entries(cache.pages).sort(([a], [b]) => Number(a) - Number(b)))
    writeFileSync(CACHE, JSON.stringify(cache, null, 2) + '\n')
    console.log(`n${page.n}: ${reading.tables.length} tables, ${reading.diagrams.length} diagrams, ${usage.input}+${usage.output} tokens, $${spent().toFixed(2)} so far`)
  }
}
await Promise.all([worker(), worker(), worker(), worker()])
console.log(`done: $${spent().toFixed(2)}`)
