// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// How the multi-modal eval (run.ts) decides that an answer states a fact. Each case's fact has a
// few match terms ("128 kpps", "four", "19°"); the fact is met when one of them is in the shown
// answer as a whole term, not as part of a longer word or number. A plain substring test would let
// "12" match "120" or "2012", and "5" match "0.5", so a short number would pass almost any answer.
// Kept apart from run.ts, which calls the models when it loads, so the tests can import it.

/**
 * Text as the match compares it: lower-cased, every hyphen a space (so "115-volt" matches
 * "115 volt"), every run of whitespace one space, and the typographic prime marks (′ ″) and curly
 * quotes written as the plain ' and " that the cases use. The hyphen goes before the spaces are
 * collapsed, so "115 - volt" is one space too.
 */
export function norm(text: string): string {
  return text.replace(/[′‘’]/g, "'").replace(/[″“”]/g, '"').replace(/[-‐‑]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
}

/** A string with every character a regular expression treats as special escaped, so it matches only itself. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether `answer` holds `term` as a whole term. The term's edges decide what may sit beside it:
 *
 *   - starts with a letter or digit: no letter or digit just before it, and when it starts with a
 *     digit, no "1." or "1," before it either, so "5" is not the end of "0.5" or "1,5";
 *   - ends with a digit: no letter or digit just after it, and no ".5" or ",000" after it, so "12"
 *     is not the start of "120", "12.5" or "12,000";
 *   - ends with a letter: an "s" or "es" may follow (a plural: "flow limiters", "44 watts"), then
 *     no further letter or digit, so "four" does not match "fourteen";
 *   - starts or ends with anything else ("19°", "45'", "(4)"): that character is its own edge.
 *
 * Both sides go through `norm` first, so case, spacing, hyphens and prime marks do not matter.
 */
export function mentions(answer: string, term: string): boolean {
  const t = norm(term)
  let pattern = escape(t)
  if (/^[\p{L}\p{N}]/u.test(t)) pattern = `(?<![\\p{L}\\p{N}])${pattern}`
  if (/^\p{N}/u.test(t)) pattern = `(?<!\\p{N}[.,])${pattern}`
  if (/\p{N}$/u.test(t)) pattern = `${pattern}(?![\\p{L}\\p{N}])(?![.,]\\p{N})`
  else if (/\p{L}$/u.test(t)) pattern = `${pattern}(?:e?s)?(?![\\p{L}\\p{N}])`
  return new RegExp(pattern, 'u').test(norm(answer))
}

/** One required fact of a case: what it is, and the terms any one of which states it. */
export interface Fact {
  fact: string
  match: string[]
}

/** Each fact of a case, and whether the answer states it: one of its match terms, as a whole term. */
export function factsMet(answer: string, facts: Fact[]): { fact: string; met: boolean }[] {
  return facts.map((f) => ({ fact: f.fact, met: f.match.some((term) => mentions(answer, term)) }))
}

/**
 * A case passes when something was shown, every fact is in it, and a passage it cites holds the
 * case's own page: an answer that states the right figure from another page (a table that repeats
 * a diagram's value, say) does not show that the pipeline read the page the question is about.
 */
export function passes(answer: string, facts: { met: boolean }[], pageCited: boolean): boolean {
  return answer !== '' && facts.every((f) => f.met) && pageCited
}
