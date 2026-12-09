// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

/**
 * Agentic search: the model searches the documents itself, as many times as it needs, before it answers.
 *
 * The pipeline's ordinary ask (`askPages`, multimodal.ts) is single-shot: the question is searched once, the
 * reranker picks twelve passages, and the answer is written from those. When the answer needs two facts on two
 * pages, one search has to find both, with the question's words. A question that compares the descent engine
 * with the ascent engine is mostly about one of them in its words, so one search often brings back one side.
 *
 * Here the model is given two tools and decides how to use them (`agenticSearch`, the loop):
 *
 *   search(query)    the pipeline's own retrieval: BM25 and bge-m3 vectors fused by rank, then the Haiku
 *                    rerank, cut to the best SEARCH_RESULTS passages, each under its id and page (`searchTool`);
 *   read_page(page)  every passage of one page, in order (`readPageTool`).
 *
 * Each model call returns either tool calls or an answer. The loop runs the tool calls and sends their results
 * back as `tool_result` blocks, so the model can search again with other words, search for the second half of a
 * comparison, or read the page a passage refers to. When it answers instead of calling a tool, the loop ends.
 *
 * Two caps in code bound the loop whatever the model does: MAX_STEPS model calls and MAX_TOOL_CALLS tool calls.
 * When either is reached, the next call is made with `tool_choice: none`, which lets the model answer but not
 * call a tool, so a model that keeps searching still answers from what it found.
 *
 * The answer follows the pipeline's answer rules (models.ts ANSWER_RULES): each sentence ends with the ids of the
 * passages it rests on. It is then checked as every answer is (check.ts, `checkReply` below): every id it cites
 * must be a passage a tool returned in this loop, and every figure must be in a passage it cites. What fails is
 * not shown.
 */
import type Anthropic from '@anthropic-ai/sdk'
import { checkUnits, uncited, units, type Counts, type RawUnit } from './check'
import { ANSWER_RULES, rerank, type Claude, type Embed } from './models'
import { nearest, POOL, type PageIndex } from './multimodal'
import { fuseKeywordAndVector, type Chunk } from './retrieval'

/**
 * The model that searches and answers: Claude Sonnet 5.5, the pipeline's answer model (models.ts ANSWER_MODEL).
 * The single-shot baseline answers with it too, so the eval compares the two ways of searching and not two
 * models. It is half the price of Opus 5.5 (list prices on 2026-12-09: $2 and $10 a million input and output tokens, against $4 and $20),
 * and a loop sends the whole conversation again on every call, so the price is paid once per step.
 */
export const AGENT_MODEL = 'claude-sonnet-5-5'

/** At most this many model calls for one question: the last one is made with tool use turned off. */
export const MAX_STEPS = 8

/** At most this many tool calls for one question; a call past it is answered with an error and not run. */
export const MAX_TOOL_CALLS = 12

/** How many passages one search returns: about 1,200 tokens of text, so each search adds little to the next call. */
export const SEARCH_RESULTS = 5

/** One Messages API call, not streamed. The eval passes the SDK's `client.messages.create`; the tests pass a scripted one. */
export type CreateMessage = (params: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>

/** What the loop calls: the agent model, the reranker inside `search`, and the embedding model (none: BM25 alone). */
export interface AgentModels {
  create: CreateMessage
  claude: Claude
  embed?: Embed
}

/**
 * The two tools, as the Messages API takes them: a name, a description the model reads to decide when to call
 * it, and a JSON Schema of its input. `strict: true` makes the API hold the model's input to the schema, so
 * `query` is always a string and `page` an integer; the loop checks them all the same (`runTool`), since a
 * scripted or changed model may not.
 */
export const TOOLS: Anthropic.Tool[] = [
  {
    name: 'search',
    description: `Search the handbook for passages about one thing. Returns up to ${SEARCH_RESULTS} passages, best first, each under its id and page. Call it once for each fact the question needs, and again with other words (the handbook's own labels and abbreviations) when the passages do not hold the fact.`,
    input_schema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What to look for, in a few words, such as "ascent engine combustion chamber pressure".' } },
      required: ['query'],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: 'read_page',
    description: 'Read every passage of one page of the handbook, in order. Call it when a passage is cut off, when it refers to the rest of its table or figure, or when the question names a page.',
    input_schema: {
      type: 'object',
      properties: { page: { type: 'integer', description: 'The page number, as a passage shows it ("page 365").' } },
      required: ['page'],
      additionalProperties: false,
    },
    strict: true,
  },
]

/**
 * The agent's instructions: how to search, when to stop, then the pipeline's answer rules, which say how to cite.
 * The answer rules speak of "passages"; here those are the passages the tools returned.
 */
export const AGENT_RULES = `You answer a question about the Apollo Lunar Module operations handbook by searching it with your tools.
- Search for each fact the question needs. A question that compares two things needs a search for each of them.
- When a search does not bring back the fact, search again with other words: the handbook's labels and abbreviations (DPS for the descent propulsion section, APS for ascent, RCS, DECA, ED) or the name of the table or figure it would be in.
- When a passage refers to another figure, table or system, search for that, or read the page it is on.
- Stop searching as soon as the passages you have hold every fact the question asks for, and answer.
- Answer only what the question asks, in at most four sentences, or a list with at most a one-sentence introduction and nothing after it. State each figure as a passage prints it: do not work out a difference, a sum or a ratio, because a figure no passage prints is refused.
The passages your tools return are the passages of the rules below, and the id in square brackets before each one is the id to cite.

${ANSWER_RULES}`

/** One tool call of the loop, kept for the eval's trace: what was asked, and which pages came back. */
export interface TraceStep {
  /** The model call that asked for it, from 1. */
  step: number
  tool: string
  input: unknown
  /** The pages of the passages the tool returned, in order, each once. */
  pages: number[]
  /** Why the call returned no passages: the tool's error, as the model was told it. */
  error?: string
}

/** One question's result: the checked answer, what it cites, and how the loop got there. */
export interface AgentAnswer {
  /** The checked answer as shown; empty when nothing passed. */
  answer: string
  refused: 'empty' | 'uncited' | 'ungrounded' | 'overlong' | null
  /** The final reply as the model wrote it, its citation markers in it. */
  raw: string
  /** The passages the shown answer cites. */
  cited: Chunk[]
  /** Every passage a tool returned: what the answer may cite. */
  seen: Chunk[]
  /** How the loop ended: the model chose to answer, or answered because a cap turned tools off, or never answered. */
  stopped: 'answered' | 'capped' | 'no-answer'
  steps: number
  toolCalls: number
  trace: TraceStep[]
  /** The agent model's tokens over every step (the reranker's are not here). */
  usage: { input_tokens: number; output_tokens: number }
}

/**
 * The loop. Each turn: one model call with the conversation so far; if the reply calls tools, run each one, add
 * the reply and the results to the conversation, and call again; if it does not, the reply is the answer.
 */
export async function agenticSearch(question: string, index: PageIndex, models: AgentModels): Promise<AgentAnswer> {
  // The conversation, sent whole on every call: the question, then each reply and the results of its tool calls.
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }]
  // Every passage a tool has returned, by id: the answer may cite these and nothing else.
  const seen = new Map<string, Chunk>()
  const trace: TraceStep[] = []
  const usage = { input_tokens: 0, output_tokens: 0 }
  let toolCalls = 0

  for (let step = 1; step <= MAX_STEPS; step++) {
    // On the last step, or once the tool budget is spent, the model may answer but not call a tool.
    const capped = step === MAX_STEPS || toolCalls >= MAX_TOOL_CALLS
    const reply = await models.create({
      model: AGENT_MODEL,
      // Sonnet 5.5 thinks before it replies unless told not to (adaptive thinking is its default), and the
      // thinking counts against this limit: room for it and a full answer on every step.
      max_tokens: 4096,
      system: AGENT_RULES,
      tools: TOOLS,
      tool_choice: capped ? { type: 'none' } : { type: 'auto' },
      messages,
    })
    usage.input_tokens += reply.usage.input_tokens
    usage.output_tokens += reply.usage.output_tokens

    // The reply goes into the conversation whole, its thinking and tool calls included: the API needs each
    // tool call in the history to match the tool result that answers it.
    messages.push({ role: 'assistant', content: reply.content })

    // A reply that stopped for any reason but `tool_use` is the answer: the model chose to stop, or it was cut
    // off (`max_tokens`) or refused. Its tool calls, if any, are not run, since a call cut off at `max_tokens`
    // can carry a partial input. The text is checked against the passages the tools returned.
    const calls = reply.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use')
    if (reply.stop_reason !== 'tool_use' || calls.length === 0) {
      const raw = reply.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
      return { ...checkReply(raw, [...seen.values()], question), raw, seen: [...seen.values()], stopped: capped ? 'capped' : 'answered', steps: step, toolCalls, trace, usage }
    }

    // Run each tool call, in order, and answer all of them in one user turn: every `tool_use` id gets its `tool_result`.
    const results: Anthropic.ToolResultBlockParam[] = []
    for (const call of calls) {
      toolCalls++
      // Past the budget a call is not run; the model is told so, and its next call has tools turned off.
      const result = toolCalls > MAX_TOOL_CALLS ? { error: `The budget of ${MAX_TOOL_CALLS} tool calls is spent. Answer from the passages you have.` } : await runTool(call, index, models)

      const chunks = 'chunks' in result ? result.chunks : []
      for (const chunk of chunks) seen.set(chunk.id, chunk)
      trace.push({ step, tool: call.name, input: call.input, pages: [...new Set(chunks.map((chunk) => chunk.page))], ...('error' in result ? { error: result.error } : {}) })

      // An error goes back as the result's text with `is_error`, so the model reads why and can try again differently.
      results.push('error' in result
        ? { type: 'tool_result', tool_use_id: call.id, content: result.error, is_error: true }
        : { type: 'tool_result', tool_use_id: call.id, content: passagesText(result.chunks) })
    }
    messages.push({ role: 'user', content: results })
  }

  // Only a model that calls a tool even with tools turned off gets here: there is no answer to show.
  return { answer: '', refused: 'empty', raw: '', cited: [], seen: [...seen.values()], stopped: 'no-answer', steps: MAX_STEPS, toolCalls, trace, usage }
}

/** A tool's result: the passages it found, or why it found none. */
type ToolResult = { chunks: Chunk[] } | { error: string }

/**
 * One tool call run: the input checked against the tool's schema, then the tool. A tool that throws (the
 * embedding model down, say) becomes an error result rather than ending the loop, so the model can carry on.
 */
async function runTool(call: Anthropic.ToolUseBlock, index: PageIndex, models: AgentModels): Promise<ToolResult> {
  const input = call.input as Record<string, unknown>
  try {
    if (call.name === 'search' && typeof input.query === 'string' && input.query.trim() !== '') return { chunks: await searchTool(input.query, index, models) }
    if (call.name === 'read_page' && Number.isInteger(input.page)) return readPageTool(input.page as number, index)
    if (call.name === 'search' || call.name === 'read_page') return { error: `The input does not fit ${call.name}'s schema: ${JSON.stringify(call.input)}` }
    return { error: `There is no tool named ${call.name}. The tools are search and read_page.` }
  } catch (error) {
    return { error: `${call.name} failed: ${error instanceof Error ? error.message : String(error)}` }
  }
}

/**
 * The `search` tool: the single-shot ask's retrieval (`askPages`, ASK 3-5) on the model's query instead of the
 * question. The query's nearest chunks by meaning (bge-m3) are fused with BM25's by reciprocal rank into a pool of
 * 48, Haiku reranks the pool, and the best SEARCH_RESULTS are returned. They are not widened: the model can read
 * the rest of a page with `read_page` when it needs it.
 */
export async function searchTool(query: string, index: PageIndex, models: AgentModels): Promise<Chunk[]> {
  let near: string[] = []
  if (models.embed !== undefined && index.vectors.size > 0) {
    const [values] = await models.embed([query])
    near = nearest(index, values, POOL)
  }
  const pool = fuseKeywordAndVector(index.chunks, query, POOL, near)
  return (await rerank(models.claude, query, pool)).slice(0, SEARCH_RESULTS)
}

/** The `read_page` tool: every chunk of the page, in order; for a page the corpus does not hold, the pages it does. */
export function readPageTool(page: number, index: PageIndex): ToolResult {
  const chunks = index.chunks.filter((chunk) => chunk.page === page)
  if (chunks.length > 0) return { chunks }
  const pages = [...new Set(index.chunks.map((chunk) => chunk.page))].sort((a, b) => a - b)
  return { error: `There is no page ${page}. The pages are ${pages.join(', ')}.` }
}

/** Passages as the model reads them in a tool result: each under its id and page, as the single-shot answer's prompt lists them. */
export function passagesText(chunks: Chunk[]): string {
  if (chunks.length === 0) return 'No passages matched.'
  return chunks.map((chunk) => `[${chunk.id}] (page ${chunk.page})\n${chunk.text}`).join('\n\n')
}

/**
 * The final reply checked unit by unit, as `askPages` checks the single-shot answer: `units` cuts it into
 * sentences and list lines; a sentence with no ids waits for the next one that has them; `checkUnits` checks each
 * group against `given` (every cited id a passage the tools returned, every figure in a cited passage); the first
 * group that fails ends the answer, and what passed before it is what is shown.
 */
export function checkReply(raw: string, given: Chunk[], question: string): Pick<AgentAnswer, 'answer' | 'refused' | 'cited'> {
  const shown: { kind: RawUnit['kind']; text: string }[] = []
  const cited = new Set<Chunk>()
  const counts: Counts = { prose: 0, items: 0 }
  const held: RawUnit[] = []
  let refused: AgentAnswer['refused'] = null
  for (const unit of units(raw, true)) {
    if (uncited(unit)) {
      held.push(unit)
      continue
    }
    const checked = checkUnits([...held.splice(0), unit], given, question, counts)
    if (!checked.ok) {
      refused = checked.reason
      break
    }
    for (const one of checked.units) {
      shown.push(one)
      if (one.kind === 'item') counts.items++
      else counts.prose++
    }
    for (const chunk of checked.cited) cited.add(chunk)
  }

  // A reply that ended on uncited sentences, or said nothing at all, is refused as the Worker refuses it.
  if (refused === null && held.length > 0) refused = 'uncited'
  if (refused === null && shown.length === 0) refused = 'empty'

  // Prose sentences joined, then each list item on a "- " line.
  const prose = shown.filter((unit) => unit.kind !== 'item').map((unit) => unit.text).join(' ')
  const items = shown.filter((unit) => unit.kind === 'item').map((unit) => `- ${unit.text}`)
  return { answer: [prose, ...items].filter(Boolean).join('\n'), refused, cited: [...cited] }
}
