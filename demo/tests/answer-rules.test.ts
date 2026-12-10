// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The answer rules' lines written from the agentic eval's misses (README.md, "Agentic search over the handbook"):
// every one of the agent's misses on the first held-out set was a sentence the check refused, not a page its searches
// failed to find. The lines are in the shared ANSWER_RULES, so the single-shot answer and the agent answer under them alike.
import { describe, expect, it } from 'vitest'
import { AGENT_RULES } from '../src/agentic'
import { ANSWER_RULES } from '../src/models'

describe('the answer rules', () => {
  it('ask for one fact a sentence, ids copied whole, no sentence without ids or about the search, at most four', () => {
    expect(ANSWER_RULES).toContain('Each sentence states one fact.')
    expect(ANSWER_RULES).toContain('copied exactly as they appear before each passage, letters included')
    expect(ANSWER_RULES).toContain('there is no summary or opening sentence without ids, and no sentence about the search')
    expect(ANSWER_RULES).toContain('never more than four')
    // Shared: the agent's rules hold them word for word.
    expect(AGENT_RULES).toContain(ANSWER_RULES)
  })
})
