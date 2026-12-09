// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// How the agentic eval (run.ts) scores an answer. A fact is stated as the multi-modal eval decides it
// (../multimodal/score.ts, `mentions`): one of its match terms in the shown answer as a whole term, so "12" does
// not match "120". A term is what the case writer listed: every figure in the held-out set (heldout.jsonl) carries
// its unit ("260 psi"); the original set (cases.jsonl) also has bare figures ("10,730", "103.4") and names ("k14").
// What is new here is the page: each fact names the page it is on, and a case passes only when every fact is
// stated and attributed to its page: a shown sentence (or list line) that states the fact cites a passage on that
// page or one of its or_pages. A two-page question answered from one page, even with the right figures, has not
// shown it read the second page; and two facts with the same figure on two pages (ag-07's 333 psia) each need a
// sentence citing their own page.
// Kept apart from run.ts, which calls the models when it loads, so the tests can import it.
import { factsMet, mentions, type Fact } from '../multimodal/score'

/** One required fact: the terms any one of which states it, and the page it is on (or other pages that state it too). */
export interface PageFact extends Fact {
  page: number
  or_pages?: number[]
}

/** One golden-set case: a question whose facts are on two or more pages, or a single-page control. */
export interface Case {
  id: string
  kind: 'compare' | 'follow' | 'combine' | 'control'
  question: string
  required_facts: PageFact[]
  notes: string
}

/** The pages a case's facts are on, each fact's own first: the pages a full answer must cite. */
export const casePages = (c: Case): number[] => [...new Set(c.required_facts.map((f) => f.page))]

/** One shown sentence or list line, and the pages of the passages it cites. */
export interface ShownUnit {
  text: string
  pages: number[]
}

/**
 * A case scored: each fact stated or not, each fact's page cited or not, and the pass, which needs both for every
 * fact. With `shown` (the eval passes it), a fact's page counts only when a shown unit states the fact and cites its
 * page or one of its `or_pages`; without it, when the page is anywhere among `citedPages`.
 */
export function scoreCase(c: Case, answer: string, citedPages: number[], shown?: ShownUnit[]) {
  const facts = factsMet(answer, c.required_facts)
  const pagesCited = c.required_facts.map((f) => {
    const pages = [f.page, ...(f.or_pages ?? [])]
    if (shown === undefined) return pages.some((page) => citedPages.includes(page))
    return shown.some((unit) => f.match.some((term) => mentions(unit.text, term)) && unit.pages.some((page) => pages.includes(page)))
  })
  const factsStated = answer !== '' && facts.every((f) => f.met)
  return { facts, factsStated, allPagesCited: pagesCited.every(Boolean), pass: factsStated && pagesCited.every(Boolean) }
}
