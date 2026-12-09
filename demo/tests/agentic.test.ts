// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Agentic search (demo/src/agentic.ts) over the cached page readings of the Apollo LM handbook. The agent model is a
// script: each test lists the replies it gives, in order, as the Messages API would (text and tool_use blocks), and
// records every request the loop sends. The reranker and the embedding model are the suite's scripted ones
// (tests/support/scripted.ts). Nothing here calls Anthropic or Workers AI.
import type Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import casesText from '../../evals/agentic/cases.jsonl?raw'
import pagesList from '../../evals/corpus/apollo-lm/pages.json'
import readingsFile from '../../evals/corpus/apollo-lm/readings.json'
import { mentions } from '../../evals/multimodal/score'
import { scoreCase, type Case } from '../../evals/agentic/score'
import { AGENT_MODEL, AGENT_RULES, agenticSearch, checkReply as agentCheckReply, MAX_STEPS, MAX_TOOL_CALLS, SEARCH_RESULTS, stoppedBy, TOOLS, type CreateMessage } from '../src/agentic'
import { checkReply } from '../src/check'
import heldoutText from '../../evals/agentic/heldout.jsonl?raw'
import { ANSWER_RULES, type Embed } from '../src/models'
import { indexPages, readingText, type PageReading } from '../src/multimodal'
import { claude, embed } from '../../tests/support/scripted'

const readings = (readingsFile as { pages: Record<string, { reading: PageReading }> }).pages
const pages = pagesList as { n: number }[]

// The corpus as the eval builds it for both modes: each page's reading as text, no pictures.
const index = await indexPages(pages.map((page) => ({ file: 'apollo-lm-handbook', page: page.n, text: readingText(readings[page.n].reading) })), embed)

/** A block of a scripted reply: text, or a tool call with its input. */
type Block = { text: string } | { tool: string; input: Record<string, unknown> }

/**
 * The agent model as a script: the n-th call gets the n-th reply, as a Messages API `Message`. A reply with a tool
 * call stops with `tool_use`, one without with `end_turn`. Each tool call gets an id the test can find again
 * (`call-<step>-<n>`), and every request sent is kept in `sent`. A reply may be a function of the request, to
 * answer from what the tools returned.
 */
function scripted(replies: (Block[] | ((request: Anthropic.MessageCreateParamsNonStreaming) => Block[]))[]) {
  const sent: Anthropic.MessageCreateParamsNonStreaming[] = []
  const create: CreateMessage = async (request) => {
    // A copy of the request as it is now: the loop goes on adding to the same messages array.
    sent.push(structuredClone(request))
    const step = sent.length
    const script = replies[step - 1] ?? replies[replies.length - 1]
    const blocks = typeof script === 'function' ? script(request) : script
    const content = blocks.map((block, n) =>
      'tool' in block ? { type: 'tool_use', id: `call-${step}-${n}`, name: block.tool, input: block.input } : { type: 'text', text: block.text, citations: null },
    )
    const toolUse = blocks.some((block) => 'tool' in block)
    return { id: `msg-${step}`, type: 'message', role: 'assistant', model: AGENT_MODEL, content, stop_reason: toolUse ? 'tool_use' : 'end_turn', stop_sequence: null, usage: { input_tokens: 100, output_tokens: 10 } } as unknown as Anthropic.Message
  }
  return { create, sent }
}

/** The tool results the loop sent back in the request's last user turn. */
function lastResults(request: Anthropic.MessageCreateParamsNonStreaming): Anthropic.ToolResultBlockParam[] {
  const turn = request.messages[request.messages.length - 1]
  return Array.isArray(turn.content) ? (turn.content as Anthropic.ToolResultBlockParam[]) : []
}

/** The ids of the passages in a tool result's text, in order: "[p365-1] (page 365)". */
const idsIn = (text: unknown) => [...String(text).matchAll(/^\[(p\d+-\d+)\] \(page \d+\)$/gm)].map((match) => match[1])

describe('the agentic search loop', () => {
  it('searches, reads a page, then answers; the answer is checked and cites what the tools returned', async () => {
    const { create, sent } = scripted([
      [{ text: 'Searching for the descent figure first.' }, { tool: 'search', input: { query: 'descent relief valve cracking pressure' } }],
      [{ tool: 'read_page', input: { page: 385 } }],
      // The answer quotes page 385's relief valve row and cites the passage that holds it.
      (request) => {
        const passage = idsIn(lastResults(request)[0].content).find((id) => index.chunks.find((chunk) => chunk.id === id)?.text.includes('cracking pressure | Value: 245 psia'))
        return [{ text: `The ascent relief valve cracks at 245 psia [${passage}].` }]
      },
    ])
    const asked = await agenticSearch('Which relief valve cracks first?', index, { create, claude, embed })

    expect(asked.stopped).toBe('answered')
    expect([asked.steps, asked.toolCalls]).toEqual([3, 2])
    expect(asked.refused).toBeNull()
    expect(asked.answer).toBe('The ascent relief valve cracks at 245 psia.')
    expect(asked.cited.map((chunk) => chunk.page)).toEqual([385])
    // The trace: what each step asked for and which pages came back.
    expect(asked.trace.map((one) => [one.step, one.tool, one.input])).toEqual([
      [1, 'search', { query: 'descent relief valve cracking pressure' }],
      [2, 'read_page', { page: 385 }],
    ])
    expect(asked.trace[0].pages.length).toBeGreaterThan(0)
    expect(asked.trace[1].pages).toEqual([385])
    expect(asked.usage).toEqual({ input_tokens: 300, output_tokens: 30 })
  })

  it('sends the model, the rules, both tools and the whole conversation on every call', async () => {
    const { create, sent } = scripted([[{ tool: 'search', input: { query: 'ascent engine thrust' } }], [{ text: 'Done.' }]])
    await agenticSearch('How strong is the ascent engine?', index, { create, claude, embed })

    expect(sent[0].model).toBe(AGENT_MODEL)
    expect(sent[0].system).toBe(AGENT_RULES)
    expect(AGENT_RULES).toContain(ANSWER_RULES)
    expect(sent[0].tools).toEqual(TOOLS)
    expect(sent[0].tool_choice).toEqual({ type: 'auto' })
    expect(sent[0].messages).toEqual([{ role: 'user', content: 'How strong is the ascent engine?' }])

    // The second call carries the question, the model's tool call as it was, and one result answering it by id.
    expect(sent[1].messages.map((message) => message.role)).toEqual(['user', 'assistant', 'user'])
    expect(sent[1].messages[1].content).toEqual([{ type: 'tool_use', id: 'call-1-0', name: 'search', input: { query: 'ascent engine thrust' } }])
    const [result] = lastResults(sent[1])
    expect(result.tool_use_id).toBe('call-1-0')
    expect(result.is_error).toBeUndefined()
    // At most SEARCH_RESULTS passages, each under its id and page.
    expect(idsIn(result.content).length).toBeGreaterThan(0)
    expect(idsIn(result.content).length).toBeLessThanOrEqual(SEARCH_RESULTS)
  })

  it('reads a whole page: every chunk of it, in order', async () => {
    const { create, sent } = scripted([[{ tool: 'read_page', input: { page: 348 } }], [{ text: 'Done.' }]])
    await agenticSearch('q', index, { create, claude, embed })
    expect(idsIn(lastResults(sent[1])[0].content)).toEqual(index.chunks.filter((chunk) => chunk.page === 348).map((chunk) => chunk.id))
  })

  it('answers several tool calls in one reply, each with its own result', async () => {
    const { create, sent } = scripted([
      [{ tool: 'search', input: { query: 'descent engine thrust' } }, { tool: 'search', input: { query: 'ascent engine thrust' } }],
      [{ text: 'Done.' }],
    ])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect(lastResults(sent[1]).map((result) => result.tool_use_id)).toEqual(['call-1-0', 'call-1-1'])
    expect([asked.steps, asked.toolCalls]).toEqual([2, 2])
  })
})

describe('tool errors go back to the model, and the loop carries on', () => {
  it('a page the corpus does not hold: an error naming the pages it does', async () => {
    const { create, sent } = scripted([[{ tool: 'read_page', input: { page: 999 } }], [{ text: 'Done.' }]])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    const [result] = lastResults(sent[1])
    expect(result.is_error).toBe(true)
    expect(result.content).toMatch(/^There is no page 999\. The pages are 39, 67, 78, .*715\.$/)
    expect(asked.trace[0]).toMatchObject({ tool: 'read_page', pages: [], error: result.content })
    expect(asked.steps).toBe(2)
  })

  it('a tool that does not exist, and an input outside the schema', async () => {
    const { create, sent } = scripted([
      [{ tool: 'delete_page', input: { page: 39 } }, { tool: 'search', input: { query: 7 } }, { tool: 'read_page', input: { page: '39' } }],
      [{ text: 'Done.' }],
    ])
    await agenticSearch('q', index, { create, claude, embed })
    const results = lastResults(sent[1])
    expect(results.map((result) => result.is_error)).toEqual([true, true, true])
    expect(results[0].content).toBe('There is no tool named delete_page. The tools are search and read_page.')
    expect(results[1].content).toMatch(/does not fit search's schema/)
    expect(results[2].content).toMatch(/does not fit read_page's schema/)
  })

  it('a search whose embedding model fails: an error result, not a failed loop', async () => {
    const down: Embed = async () => {
      throw new Error('embedding model down')
    }
    const { create, sent } = scripted([[{ tool: 'search', input: { query: 'helium' } }], [{ text: 'Done.' }]])
    const asked = await agenticSearch('q', index, { create, claude, embed: down })
    expect(lastResults(sent[1])[0]).toMatchObject({ is_error: true, content: 'search failed: embedding model down' })
    expect(asked.stopped).toBe('answered')
  })
})

describe('the caps', () => {
  it(`turns tools off on step ${MAX_STEPS}, so a model that keeps searching still answers`, async () => {
    // One search a step, for ever; on the step with tools off it answers.
    const { create, sent } = scripted([
      (request) => (request.tool_choice?.type === 'none' ? [{ text: 'Done.' }] : [{ tool: 'search', input: { query: `try ${request.messages.length}` } }]),
    ])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect(sent.length).toBe(MAX_STEPS)
    expect(sent.slice(0, -1).every((request) => request.tool_choice?.type === 'auto')).toBe(true)
    expect(sent[MAX_STEPS - 1].tool_choice).toEqual({ type: 'none' })
    expect([asked.stopped, asked.steps, asked.toolCalls]).toEqual(['capped', MAX_STEPS, MAX_STEPS - 1])
  })

  it(`runs at most ${MAX_TOOL_CALLS} tool calls; the rest are refused and the next call has tools off`, async () => {
    // Five searches a reply: the third reply passes the budget of twelve.
    const five = Array.from({ length: 5 }, (_, n) => ({ tool: 'search', input: { query: `helium ${n}` } }))
    const { create, sent } = scripted([(request) => (request.tool_choice?.type === 'none' ? [{ text: 'Done.' }] : five)])
    const asked = await agenticSearch('q', index, { create, claude, embed })

    const third = lastResults(sent[3])
    expect(third.map((result) => result.is_error === true)).toEqual([false, false, true, true, true])
    expect(third[2].content).toBe(`The budget of ${MAX_TOOL_CALLS} tool calls is spent. Answer from the passages you have.`)
    expect(sent[3].tool_choice).toEqual({ type: 'none' })
    expect([asked.stopped, asked.steps, asked.toolCalls]).toEqual(['capped', 4, 15])
    // Only the calls within the budget ran: the refused ones returned no pages.
    expect(asked.trace.filter((one) => one.error === undefined)).toHaveLength(MAX_TOOL_CALLS)
  })

  it('stops with no answer when a model calls tools even with tools off', async () => {
    const { create, sent } = scripted([[{ tool: 'search', input: { query: 'again' } }]])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect(sent.length).toBe(MAX_STEPS)
    expect([asked.stopped, asked.answer, asked.refused]).toEqual(['no-answer', '', 'empty'])
  })
})

describe('stopping, and the check on the answer', () => {
  it('stops when the model answers without calling a tool, and an answer with no passages shows nothing', async () => {
    const { create, sent } = scripted([[{ text: 'The relief valve cracks at 245 psia.' }]])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect(sent.length).toBe(1)
    expect([asked.stopped, asked.steps, asked.toolCalls]).toEqual(['answered', 1, 0])
    expect([asked.answer, asked.refused]).toEqual(['', 'uncited'])
  })

  it('does not run a tool call from a reply cut off at max_tokens: that reply ends the loop', async () => {
    const { create, sent } = scripted([[{ tool: 'search', input: { query: 'helium' } }]])
    const cutOff: CreateMessage = async (request) => ({ ...(await create(request)), stop_reason: 'max_tokens' }) as Anthropic.Message
    const asked = await agenticSearch('q', index, { create: cutOff, claude, embed })
    expect(sent.length).toBe(1)
    expect([asked.stopped, asked.stopReason, asked.toolCalls, asked.trace]).toEqual(['cut-off', 'max_tokens', 0, []])
  })

  it('labels each way a reply can end by its stop_reason, never a cut-off or a refusal as an answer', async () => {
    expect(stoppedBy('end_turn', false)).toBe('answered')
    expect(stoppedBy('end_turn', true)).toBe('capped')
    expect(stoppedBy('max_tokens', false)).toBe('cut-off')
    expect(stoppedBy('model_context_window_exceeded', true)).toBe('cut-off')
    expect(stoppedBy('refusal', false)).toBe('refusal')
    const { create } = scripted([[{ text: 'No.' }]])
    const refusing: CreateMessage = async (request) => ({ ...(await create(request)), stop_reason: 'refusal' }) as Anthropic.Message
    const asked = await agenticSearch('q', index, { create: refusing, claude, embed })
    expect([asked.stopped, asked.stopReason]).toEqual(['refusal', 'refusal'])
    const answered = await agenticSearch('q', index, { create: scripted([[{ text: 'No.' }]]).create, claude, embed })
    expect([answered.stopped, answered.stopReason]).toEqual(['answered', 'end_turn'])
  })

  it('refuses a citation of a passage no tool returned', async () => {
    const { create } = scripted([[{ tool: 'read_page', input: { page: 385 } }], [{ text: 'It cracks at 245 psia [p366-1].' }]])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect([asked.answer, asked.refused]).toEqual(['', 'uncited'])
  })

  it('refuses a figure the cited passage does not state, and keeps what passed before it', async () => {
    // The chunk of page 385 that holds the relief valve's cracking pressure.
    const id = index.chunks.find((chunk) => chunk.page === 385 && chunk.text.includes('cracking pressure | Value: 245 psia'))?.id
    const { create } = scripted([
      [{ tool: 'read_page', input: { page: 385 } }],
      [{ text: `The relief valve cracks at 245 psia [${id}]. It reseats at 999 psia [${id}].` }],
    ])
    const asked = await agenticSearch('q', index, { create, claude, embed })
    expect(asked.answer).toBe('The relief valve cracks at 245 psia.')
    expect(asked.refused).toBe('ungrounded')
  })
})

describe('the agentic golden set', () => {
  const cases = casesText.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case)

  it('has about 15 questions across two or more pages and a few single-page controls', () => {
    const multi = cases.filter((c) => c.kind !== 'control')
    expect(multi.length).toBeGreaterThanOrEqual(15)
    expect(cases.filter((c) => c.kind === 'control').length).toBeGreaterThanOrEqual(3)
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length)
    for (const c of multi) expect(new Set(c.required_facts.map((f) => f.page)).size, c.id).toBeGreaterThanOrEqual(2)
  })

  it("states every fact on the page it names: one of its match terms is in that page's reading", () => {
    for (const c of cases) {
      for (const f of c.required_facts) {
        for (const page of [f.page, ...(f.or_pages ?? [])]) {
          expect(f.match.some((term) => mentions(readingText(readings[page].reading), term)), `${c.id}: ${f.fact}, page ${page}`).toBe(true)
        }
      }
    }
  })

  it('passes a case only when every fact is stated and each fact page, or another that states it, is cited', () => {
    const c = cases.find((one) => one.id === 'ag-01') as Case
    const answer = 'Descent cracks at 260 psi; ascent at 245 psia.'
    expect(scoreCase(c, answer, [365, 385]).pass).toBe(true)
    // Page 370 also states the ascent figure.
    expect(scoreCase(c, answer, [365, 370]).pass).toBe(true)
    // Right figures, one page cited: the facts are stated but the case does not pass.
    expect(scoreCase(c, answer, [365])).toMatchObject({ factsStated: true, allPagesCited: false, pass: false })
    expect(scoreCase(c, 'Descent cracks at 260 psi.', [365, 385]).pass).toBe(false)
  })
})

describe('one set of answer rules, and one check, for both modes', () => {
  it('puts every answer rule in ANSWER_RULES, which the single-shot answer uses too; the agent adds only how to search', () => {
    expect(ANSWER_RULES).toContain('never more than four')
    expect(ANSWER_RULES).toContain('State each figure as a passage prints it: do not work out a difference, a sum or a ratio')
    expect(ANSWER_RULES).toContain('nothing after it')
    // What the agent's rules add before ANSWER_RULES says how to search, not how to answer.
    const added = AGENT_RULES.replace(ANSWER_RULES, '')
    expect(added).not.toMatch(/sentences|prints|work out|difference|a list/i)
  })

  it('checks a reply in one function, shared by the single-shot ask and the agent', () => {
    expect(agentCheckReply).toBe(checkReply)
    const a = index.chunks.find((chunk) => chunk.page === 385 && chunk.text.includes('cracking pressure | Value: 245 psia')) as (typeof index.chunks)[number]
    const b = index.chunks.find((chunk) => chunk.page === 365 && chunk.text.includes('260')) as (typeof index.chunks)[number]
    // A sentence without ids is held and shown with the next cited one; each shown unit keeps the passages it cites.
    const checked = checkReply(`Yes. The ascent valve cracks at 245 psia [${a.id}]. The descent valve cracks at 260 psi [${b.id}].`, [a, b], 'q')
    expect(checked.refused).toBeNull()
    expect(checked.shown.map((unit) => [unit.text, unit.cited.map((chunk) => chunk.page)])).toEqual([
      ['Yes.', [385]],
      ['The ascent valve cracks at 245 psia.', [385]],
      ['The descent valve cracks at 260 psi.', [365]],
    ])
    // A figure the cited passage does not print ends the answer there.
    expect(checkReply(`It cracks at 245 psia [${a.id}]. The difference is 15 psi [${a.id}].`, [a, b], 'q')).toMatchObject({ answer: 'It cracks at 245 psia.', refused: 'ungrounded' })
  })
})

describe('scoring each fact against the sentence that states it', () => {
  const ag07 = casesText.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case).find((c) => c.id === 'ag-07') as Case

  it("needs a sentence citing each fact's own page, even when two facts share a figure", () => {
    const answer = 'The RCS and ascent tanks are proof tested at 333 psia. The descent tanks at 360 psia.'
    // One sentence states 333 psia citing pages 417 and 386: both facts attributed.
    expect(scoreCase(ag07, answer, [365, 386, 417], [{ text: 'The RCS and ascent tanks are proof tested at 333 psia.', pages: [386, 417] }, { text: 'The descent tanks at 360 psia.', pages: [365] }]).pass).toBe(true)
    // The 333 psia sentence cites page 417 only; page 386 is cited, but by the sentence about the descent tanks.
    expect(scoreCase(ag07, answer, [365, 386, 417], [{ text: 'The RCS and ascent tanks are proof tested at 333 psia.', pages: [417] }, { text: 'The descent tanks at 360 psia.', pages: [365, 386] }])).toMatchObject({ factsStated: true, allPagesCited: false, pass: false })
    // Without the units, the page-level rule: every page among the cited pages.
    expect(scoreCase(ag07, answer, [365, 386, 417]).pass).toBe(true)
  })
})

describe('the held-out set', () => {
  const heldout = heldoutText.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case)

  it('has 12 to 15 cases with their own ids, several of them multi-hop', () => {
    expect(heldout.length).toBeGreaterThanOrEqual(12)
    expect(heldout.length).toBeLessThanOrEqual(15)
    expect(new Set(heldout.map((c) => c.id)).size).toBe(heldout.length)
    expect(heldout.every((c) => c.id.startsWith('ho-'))).toBe(true)
    expect(heldout.filter((c) => c.kind === 'follow').length).toBeGreaterThanOrEqual(5)
  })

  it("states every fact on the page it names and its or_pages, and every figure's term carries its unit", () => {
    for (const c of heldout) {
      for (const f of c.required_facts) {
        for (const term of f.match) expect(/^[\d.,]+$/.test(term.trim()), `${c.id}: bare figure "${term}"`).toBe(false)
        for (const page of [f.page, ...(f.or_pages ?? [])]) {
          expect(f.match.some((term) => mentions(readingText(readings[page].reading), term)), `${c.id}: ${f.fact}, page ${page}`).toBe(true)
        }
      }
    }
  })
})
