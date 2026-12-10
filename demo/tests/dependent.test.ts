// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The dependent-hops set of the agentic search eval (evals/agentic/dependent.jsonl): questions whose second page is
// named only indirectly, so the term that finds it is on the first page. Written blind from the corpus alone, then
// kept only where one search on the question's words did not give single-shot the second page (evals/agentic/reach.ts,
// evals/agentic/drafts/). The same checks as the held-out sets' (heldout2.test.ts), and each case's link: its term on
// both pages and not in the question.
import { describe, expect, it } from 'vitest'
import readingsFile from '../../evals/corpus/apollo-lm/readings.json'
import { mentions } from '../../evals/multimodal/score'
import type { Case } from '../../evals/agentic/score'
import dependentText from '../../evals/agentic/dependent.jsonl?raw'
import heldout2Text from '../../evals/agentic/heldout2.jsonl?raw'
import heldoutText from '../../evals/agentic/heldout.jsonl?raw'
import casesText from '../../evals/agentic/cases.jsonl?raw'
import reach from '../../evals/agentic/drafts/dependent-reach2.json'
import { readingText, type PageReading } from '../src/multimodal'

type Linked = Case & { link: { page_a: number; page_b: number | null; term: string } }
const readings = (readingsFile as { pages: Record<string, { reading: PageReading }> }).pages
const parse = (text: string) => text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Linked)
const searchable = (page: number) => readingText(readings[page].reading)

describe('the dependent-hops set', () => {
  const set = parse(dependentText)

  it('has its own ids, mostly two-page follow cases and at least one control', () => {
    expect(set.length).toBeGreaterThanOrEqual(8)
    expect(new Set(set.map((c) => c.id)).size).toBe(set.length)
    expect(set.every((c) => c.id.startsWith('dk-'))).toBe(true)
    expect(set.filter((c) => c.kind === 'follow').length).toBeGreaterThanOrEqual(set.length - 3)
    expect(set.some((c) => c.kind === 'control')).toBe(true)
  })

  it('asks no question of the earlier sets', () => {
    const earlier = new Set([...parse(heldoutText), ...parse(heldout2Text), ...parse(casesText)].map((c) => c.question))
    for (const c of set) expect(earlier.has(c.question), c.id).toBe(false)
  })

  it("states every fact on the page it names and its or_pages, and every figure's term carries its unit", () => {
    for (const c of set) {
      expect(c.required_facts.length, c.id).toBeGreaterThan(0)
      for (const f of c.required_facts) {
        for (const term of f.match) expect(/^[\d.,]+$/.test(term.trim()), `${c.id}: bare figure "${term}"`).toBe(false)
        for (const page of [f.page, ...(f.or_pages ?? [])]) {
          expect(readings[page], `${c.id}: page ${page} is not in the corpus`).toBeDefined()
          expect(f.match.some((term) => mentions(searchable(page), term)), `${c.id}: ${f.fact}, page ${page}`).toBe(true)
        }
      }
    }
  })

  it('links each follow case by a term on both pages that the question does not say', () => {
    for (const c of set.filter((c) => c.kind === 'follow')) {
      const { page_a, page_b, term } = c.link
      expect(page_b, c.id).not.toBeNull()
      expect(searchable(page_a).toLowerCase(), c.id).toContain(term.toLowerCase())
      expect(searchable(page_b as number).toLowerCase(), c.id).toContain(term.toLowerCase())
      expect(c.question.toLowerCase(), c.id).not.toContain(term.toLowerCase())
    }
  })

  it('keeps only cases whose second page one search did not give single-shot', () => {
    const rows = new Map(reach.rows.map((r) => [r.id, r]))
    for (const c of set.filter((c) => c.kind === 'follow')) expect(rows.get(c.id)?.b_given, c.id).toBe(false)
  })
})
