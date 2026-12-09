// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// How the agentic eval (run.ts) scores an answer. A fact is stated as the multi-modal eval decides it
// (../multimodal/score.ts, `mentions`): one of its match terms in the shown answer as a whole term, with its unit,
// so "12" does not match "120". What is new here is the page: each fact names the page it is on, and a case passes
// only when every fact is stated and, for each fact, a passage the answer cites holds that page. A two-page
// question answered from one page, even with the right figures, has not shown it read the second page.
// Kept apart from run.ts, which calls the models when it loads, so the tests can import it.
import { factsMet, type Fact } from '../multimodal/score'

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

/**
 * A case scored: each fact stated or not, each fact's page cited or not (its page or one of its `or_pages` among
 * the cited pages), and the pass, which needs both for every fact.
 */
export function scoreCase(c: Case, answer: string, citedPages: number[]) {
  const facts = factsMet(answer, c.required_facts)
  const pagesCited = c.required_facts.map((f) => [f.page, ...(f.or_pages ?? [])].some((page) => citedPages.includes(page)))
  const factsStated = answer !== '' && facts.every((f) => f.met)
  return { facts, factsStated, allPagesCited: pagesCited.every(Boolean), pass: factsStated && pagesCited.every(Boolean) }
}
