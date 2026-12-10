// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// `npm run ask`'s arguments and what it prints: no model, no file, no network here, so the suite can test both
// (demo/tests/ask.test.ts). The command itself is evals/ask/ask.ts.
import type { TraceStep } from '../../demo/src/agentic'
import { MAX_ITEMS, MAX_SENTENCES, unmarked, units } from '../../demo/src/check'
import { passagePages } from '../../demo/src/multimodal'
import type { Chunk } from '../../demo/src/retrieval'

/** The four ways to ask, in the order `--all` runs them. */
export const MODES = ['text', 'reading', 'multimodal', 'agentic'] as const
export type Mode = (typeof MODES)[number]

export const MODE_NAMES: Record<Mode, string> = {
  text: 'text-only (OCR text, one search)',
  reading: "reading (the vision model's reading, one search)",
  multimodal: 'multi-modal (the reading and page images, one search)',
  agentic: 'agentic (the model searches as many times as it decides)',
}

export const USAGE = `Usage: npm run ask -- "<question>" [--mode text|reading|multimodal|agentic] [--all] [--show]

Asks your question of the 40 pages of the Apollo LM handbook in evals/corpus/apollo-lm.
  --mode   how to ask (default multimodal)
  --all    ask it every way, one after another
  --show   after each answer, the page it cites with the parts it names boxed (needs ImageMagick)
Needs ANTHROPIC_API_KEY and wrangler login (bge-m3 embeds through Workers AI).`

/** The question and the modes to ask it in. */
export interface AskArgs {
  question: string
  modes: Mode[]
  /** Box the cited parts on the cited page after each answer (evals/ask/show.ts). Absent when not asked for. */
  show?: true
}

/** Reads the command line (after `--`). Throws an Error whose message says what is wrong, for the usage to follow. */
export function parseAskArgs(argv: string[]): AskArgs {
  const words: string[] = []
  let mode: Mode | null = null
  let all = false
  let show = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--all') all = true
    else if (arg === '--show') show = true
    else if (arg === '--mode' || arg.startsWith('--mode=')) {
      const value = arg === '--mode' ? argv[++i] : arg.slice('--mode='.length)
      if (!MODES.includes(value as Mode)) throw new Error(`--mode must be one of ${MODES.join(', ')}${value === undefined ? '' : `, not "${value}"`}`)
      mode = value as Mode
    } else if (arg.startsWith('--')) throw new Error(`unknown option ${arg}`)
    else words.push(arg)
  }
  const question = words.join(' ').trim()
  if (question === '') throw new Error('no question given')
  if (all && mode !== null) throw new Error('give --mode or --all, not both')
  return { question, modes: all ? [...MODES] : [mode ?? 'multimodal'], ...(show ? { show: true as const } : {}) }
}

/** One ask's result, whichever mode asked it: what `formatResult` prints. */
export interface AskResult {
  mode: Mode
  /** The checked answer as shown; empty when nothing passed. */
  answer: string
  refused: 'empty' | 'uncited' | 'ungrounded' | 'overlong' | null
  /** The model's reply as written, its citation markers in it. */
  raw: string
  /** How many sentences and list lines were shown. */
  shownCount: number
  /** The passages the answer was given (single-shot) or every passage a tool returned (agentic). */
  given: Chunk[]
  cited: Chunk[]
  /** The pages whose images were sent (multi-modal only). */
  pictures: number[]
  agent?: { steps: number; toolCalls: number; stopped: string; trace: TraceStep[] }
  latencyMs: number
  usd: number
}

/** Why the check stopped an answer, in words. */
export const REFUSALS: Record<NonNullable<AskResult['refused']>, string> = {
  empty: 'nothing was left to show: no passage matched, or the model said none answers it',
  uncited: 'a sentence cites no passage, or one it was not given',
  ungrounded: 'a sentence states a figure found in neither the passages it cites nor the question',
  overlong: `the answer ran past ${MAX_SENTENCES} sentences (or ${MAX_ITEMS} list lines)`,
}

const pagesLabel = (chunk: Chunk) => {
  const pages = passagePages(chunk)
  return pages.length === 1 ? `p. ${pages[0]}` : `pp. ${pages[0]}-${pages[pages.length - 1]}`
}

/** A passage's first non-empty line, cut to `width` characters. */
export function firstLine(text: string, width = 80): string {
  const line = text.split('\n').map((l) => l.trim()).find((l) => l !== '') ?? ''
  return line.length > width ? `${line.slice(0, width - 1)}…` : line
}

/** What one agentic tool call did, on one line. */
const stepLine = (t: TraceStep) => {
  const input = t.input as { query?: string; page?: number }
  const call = t.tool === 'search' ? `search "${input.query}"` : `${t.tool} ${input.page}`
  return `  step ${t.step}: ${call} -> ${t.error ? `error: ${t.error}` : t.pages.length > 0 ? `pages ${t.pages.join(', ')}` : 'nothing'}`
}

/** One ask, readably: the answer, the check, the passages, the pictures or the agent's steps, then time and cost. */
export function formatResult(r: AskResult): string {
  const out = [`== ${MODE_NAMES[r.mode]} ==`, '']
  out.push(r.answer === '' ? '(nothing shown)' : r.answer, '')

  // The check: the first sentence it refused, and why; the rest of the reply is not shown.
  if (r.refused === null) out.push('Check: every sentence passed.')
  else {
    out.push(`Check: refused (${r.refused}): ${REFUSALS[r.refused]}.`)
    const dropped = units(r.raw, true).slice(r.shownCount).map((u) => unmarked(u.raw)).filter((t) => t !== '')
    if (dropped.length > 0) out.push(`  first sentence not shown: "${dropped[0]}"${dropped.length > 1 ? ` (and ${dropped.length - 1} more)` : ''}`)
  }

  out.push('', `Cited (${r.cited.length}):`)
  for (const chunk of r.cited) out.push(`  ${pagesLabel(chunk).padEnd(12)} ${firstLine(chunk.text)}`)
  const others = r.given.filter((chunk) => !r.cited.includes(chunk))
  if (others.length > 0) {
    const pages = [...new Set(others.flatMap(passagePages))].sort((a, b) => a - b)
    out.push(`${r.mode === 'agentic' ? 'Also returned by its tools' : 'Also given'}, not cited (${others.length}): pages ${pages.join(', ')}`)
  }

  if (r.mode === 'multimodal') out.push(`Page images sent: ${r.pictures.length > 0 ? r.pictures.map((p) => `p. ${p}`).join(', ') : 'none'}`)
  if (r.agent !== undefined) {
    out.push('', `Steps: ${r.agent.steps} model calls, ${r.agent.toolCalls} tool calls, ended ${r.agent.stopped}`)
    for (const t of r.agent.trace) out.push(stepLine(t))
  }

  out.push('', `Time ${(r.latencyMs / 1000).toFixed(1)} s, cost $${r.usd.toFixed(4)}`)
  return out.join('\n')
}

/** The line after the last ask: what this call spent and where the ledger stands. */
export const formatSpend = (spent: number, total: number, cap: number) => `Spent $${spent.toFixed(4)}; ask ledger $${total.toFixed(2)} of $${cap.toFixed(2)}.`
