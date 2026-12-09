// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// `npm run ask`'s arguments and output (evals/ask/format.ts): no model is called here.
import { describe, expect, it } from 'vitest'
import { MODES, firstLine, formatResult, formatSpend, parseAskArgs, type AskResult } from '../../evals/ask/format'
import type { Chunk } from '../src/retrieval'

describe('parseAskArgs', () => {
  it('defaults to multi-modal', () => {
    expect(parseAskArgs(['What is the thrust?'])).toEqual({ question: 'What is the thrust?', modes: ['multimodal'] })
  })

  it('joins unquoted words into one question', () => {
    expect(parseAskArgs(['What', 'is', 'the', 'thrust?']).question).toBe('What is the thrust?')
  })

  it('takes --mode in either form', () => {
    expect(parseAskArgs(['q', '--mode', 'agentic']).modes).toEqual(['agentic'])
    expect(parseAskArgs(['--mode=text', 'q']).modes).toEqual(['text'])
  })

  it('runs every mode, in order, with --all', () => {
    expect(parseAskArgs(['q', '--all']).modes).toEqual([...MODES])
  })

  it('refuses what it cannot run', () => {
    expect(() => parseAskArgs([])).toThrow('no question given')
    expect(() => parseAskArgs(['q', '--mode', 'vision'])).toThrow('--mode must be one of text, reading, multimodal, agentic, not "vision"')
    expect(() => parseAskArgs(['q', '--mode'])).toThrow('--mode must be one of')
    expect(() => parseAskArgs(['q', '--all', '--mode', 'text'])).toThrow('not both')
    expect(() => parseAskArgs(['q', '--budget', '1'])).toThrow('unknown option --budget')
  })
})

const chunk = (id: string, page: number, text: string, pages?: number[]): Chunk => ({ id, file: 'apollo-lm-handbook', page, text, ...(pages ? { pages } : {}) })
const p12 = chunk('h-1-1', 12, '\nDESCENT ENGINE\nThrust is 9,870 pounds at full throttle.')
const p13 = chunk('h-1-2', 13, 'Throttle range 10 to 60 percent.', [13, 14])
const p20 = chunk('h-1-3', 20, 'Ascent stage.')

const base: AskResult = {
  mode: 'multimodal',
  answer: 'Full thrust is 9,870 pounds.',
  refused: null,
  raw: 'Full thrust is 9,870 pounds [h-1-1].',
  shownCount: 1,
  given: [p12, p13, p20],
  cited: [p12],
  pictures: [12],
  latencyMs: 4321,
  usd: 0.01234,
}

describe('formatResult', () => {
  it('prints the answer, the check, the cited passages, the pictures, time and cost', () => {
    expect(formatResult(base)).toBe([
      '== multi-modal (the reading and page images, one search) ==',
      '',
      'Full thrust is 9,870 pounds.',
      '',
      'Check: every sentence passed.',
      '',
      'Cited (1):',
      '  p. 12        DESCENT ENGINE',
      'Also given, not cited (2): pages 13, 14, 20',
      'Page images sent: p. 12',
      '',
      'Time 4.3 s, cost $0.0123',
    ].join('\n'))
  })

  it('names a refusal, why, and the first sentence the check stopped', () => {
    const out = formatResult({ ...base, mode: 'text', refused: 'ungrounded', raw: 'Full thrust is 9,870 pounds [h-1-1]. It burns 12 minutes [h-1-1]. More here [h-1-1].', pictures: [] })
    expect(out).toContain('Check: refused (ungrounded): a sentence states a figure found in neither the passages it cites nor the question.')
    expect(out).toContain('  first sentence not shown: "It burns 12 minutes." (and 1 more)')
    expect(out).not.toContain('Page images sent')
  })

  it('shows a widened passage as a page range', () => {
    expect(formatResult({ ...base, cited: [p13] })).toContain('  pp. 13-14    Throttle range 10 to 60 percent.')
  })

  it('lists each agentic step: its query or page, and what came back', () => {
    const out = formatResult({
      ...base, mode: 'agentic', pictures: [], given: [p12, p20],
      agent: {
        steps: 3, toolCalls: 2, stopped: 'answered', trace: [
          { step: 1, tool: 'search', input: { query: 'descent engine thrust' }, pages: [12, 20] },
          { step: 2, tool: 'read_page', input: { page: 99 }, pages: [], error: 'No page 99.' },
        ],
      },
    })
    expect(out).toContain('Steps: 3 model calls, 2 tool calls, ended answered')
    expect(out).toContain('  step 1: search "descent engine thrust" -> pages 12, 20')
    expect(out).toContain('  step 2: read_page 99 -> error: No page 99.')
    expect(out).toContain('Also returned by its tools, not cited (1): pages 20')
    expect(out).not.toContain('Page images sent')
  })

  it('says when nothing was shown', () => {
    expect(formatResult({ ...base, answer: '', refused: 'empty', raw: '', shownCount: 0, cited: [] })).toContain('(nothing shown)')
  })
})

describe('the small pieces', () => {
  it('cuts a long first line', () => {
    expect(firstLine('a'.repeat(100), 10)).toBe(`${'a'.repeat(9)}…`)
  })

  it('states the spend against the cap', () => {
    expect(formatSpend(0.01234, 0.5, 2)).toBe('Spent $0.0123; ask ledger $0.50 of $2.00.')
  })
})
