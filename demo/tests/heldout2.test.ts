// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The second held-out set of the agentic search eval (evals/agentic/heldout2.jsonl): written blind after the answer
// rules were changed, to measure that change on questions it was not tuned on. The same checks as the first held-out
// set's (agentic.test.ts): its own ids, several multi-hop cases, and every fact's match term in the reading of the page
// it names and of each of its or_pages, every figure with its unit.
import { describe, expect, it } from 'vitest'
import readingsFile from '../../evals/corpus/apollo-lm/readings.json'
import { mentions } from '../../evals/multimodal/score'
import type { Case } from '../../evals/agentic/score'
import heldout2Text from '../../evals/agentic/heldout2.jsonl?raw'
import heldoutText from '../../evals/agentic/heldout.jsonl?raw'
import casesText from '../../evals/agentic/cases.jsonl?raw'
import { readingText, type PageReading } from '../src/multimodal'

const readings = (readingsFile as { pages: Record<string, { reading: PageReading }> }).pages
const parse = (text: string) => text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Case)

describe('the second held-out set', () => {
  const set = parse(heldout2Text)

  it('has 12 to 16 cases with their own ids, about half of them multi-hop', () => {
    expect(set.length).toBeGreaterThanOrEqual(12)
    expect(set.length).toBeLessThanOrEqual(16)
    expect(new Set(set.map((c) => c.id)).size).toBe(set.length)
    expect(set.every((c) => c.id.startsWith('h2-'))).toBe(true)
    expect(set.filter((c) => c.kind === 'follow').length).toBeGreaterThanOrEqual(Math.floor(set.length / 2) - 1)
  })

  it('asks no question of the earlier sets', () => {
    const earlier = new Set([...parse(heldoutText), ...parse(casesText)].map((c) => c.question))
    for (const c of set) expect(earlier.has(c.question), c.id).toBe(false)
  })

  it("states every fact on the page it names and its or_pages, and every figure's term carries its unit", () => {
    for (const c of set) {
      expect(c.required_facts.length, c.id).toBeGreaterThan(0)
      for (const f of c.required_facts) {
        for (const term of f.match) expect(/^[\d.,]+$/.test(term.trim()), `${c.id}: bare figure "${term}"`).toBe(false)
        for (const page of [f.page, ...(f.or_pages ?? [])]) {
          expect(readings[page], `${c.id}: page ${page} is not in the corpus`).toBeDefined()
          expect(f.match.some((term) => mentions(readingText(readings[page].reading), term)), `${c.id}: ${f.fact}, page ${page}`).toBe(true)
        }
      }
    }
  })
})
