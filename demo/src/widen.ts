// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

/**
 * The passages the answer is written from: each chunk the reranker chose,
 * joined with the chunk before it and the chunk after it in the same file,
 * when they are on the same page or the page next to it.
 *
 * The idea of Howard's Lantern's worker/src/learner-ask.ts
 * (`wholeSections`, "Hop 6"): there the rest of each chosen statute's section
 * is added after the rerank, under a character budget. A PDF has no sections,
 * so here the unit is the neighbouring chunk. A chunk is cut at a sentence end,
 * so a rule and its exception are often split across two chunks, and the
 * reranker picks only the half that matches the question's words.
 */
import type { Chunk } from './retrieval'

/** The neighbours added stop here: 12 × 900, so the answer's context at most doubles. */
export const WIDEN_CHARS = 10_800

/**
 * Whether two chunks of one file may sit in one passage: they come from the same page, or from
 * pages next to each other (`page` and `page + 1`). In a whole PDF, chunks next to each other in
 * `seq` always do, except across a page with no text. A set of pages taken out of a longer
 * document (the multi-modal corpus is pages 184, 200, 201, ... of the handbook) is numbered on
 * through the gaps, so the chunk after page 184's last one is page 200's first: this test keeps
 * those two apart.
 */
const adjacent = (a: Chunk, b: Chunk) => Math.abs(a.page - b.page) <= 1

/**
 * `given` widened, in the reranker's order. A run of neighbouring chunks is one
 * passage, under the id of its first given chunk, so nothing is sent twice. A
 * chunk without `seq` (stored before the order was) is never widened, and is
 * never anyone's neighbour.
 */
export function widen(given: Chunk[], all: Chunk[]): Chunk[] {
  // Every chunk of the demo, looked up by its file and its place in that file.
  const bySeq = new Map<string, Chunk>()
  for (const chunk of all) if (chunk.seq != null) bySeq.set(`${chunk.file}\u0000${chunk.seq}`, chunk)
  // The chunk at a given place in a file, if there is one.
  const at = (file: string, seq: number) => bySeq.get(`${file}\u0000${seq}`)

  // Every chunk that goes in: the given ones always, then their neighbours under the budget.
  // `taken` and `placed` are sets of Chunk objects, so `has` is by identity, not text: `given`
  // holds the very objects `all` does (fuseKeywordAndVector and rerank pass them through unchanged).
  const taken = new Set<Chunk>(given)
  // One budget, in characters, shared by the whole call: not per chunk, not per side.
  let added = 0
  // In the reranker's order, so the best-ranked chunks get their neighbours first.
  for (const chunk of given) {
    // A chunk stored before the order existed has no known neighbours.
    if (chunk.seq == null) continue
    // One neighbour each side: the chunk just before and the chunk just after, in the same file.
    for (const seq of [chunk.seq - 1, chunk.seq + 1]) {
      const neighbour = at(chunk.file, seq)
      // Skipped if there is none (the file's edge), it is on a page that does not adjoin the
      // chunk's own, it is already in, or it would overspend the budget.
      if (neighbour === undefined || !adjacent(chunk, neighbour) || taken.has(neighbour) || added + neighbour.text.length > WIDEN_CHARS) continue

      // Taken: it counts against the budget.
      taken.add(neighbour)
      added += neighbour.text.length
    }
  }

  // Each given chunk's run of taken neighbours, the first time one of its chunks is reached.
  const placed = new Set<Chunk>()
  // The passages that go back to the caller, in the reranker's order.
  const passages: Chunk[] = []

  for (const chunk of given) {
    // Already inside an earlier chunk's run: it went out there, once.
    if (placed.has(chunk)) continue

    // The run starts as the chunk on its own.
    const run = [chunk]

    if (chunk.seq != null) {
      // Walk outward each way while the next chunk was taken and its page adjoins the page of the
      // run's chunk it would sit beside (run[0] going back, the run's last going forward). A run
      // grows past a chunk's own two neighbours only where given chunks lie close together in
      // the file, and two given chunks on pages far apart stay two passages.
      for (let seq = chunk.seq - 1, c = at(chunk.file, seq); c !== undefined && taken.has(c) && adjacent(c, run[0]); c = at(chunk.file, --seq)) run.unshift(c)
      for (let seq = chunk.seq + 1, c = at(chunk.file, seq); c !== undefined && taken.has(c) && adjacent(c, run[run.length - 1]); c = at(chunk.file, ++seq)) run.push(c)
    }

    // Every chunk in the run counts as sent, so none goes out twice.
    for (const c of run) placed.add(c)

    // Nothing was added around it: the chunk goes as it is.
    if (run.length === 1) {
      passages.push(chunk)
      continue
    }

    // A run is one passage, under its given chunk's id, spanning the run's pages, the texts joined.
    // `pages` lists each page once (a Set drops repeats and keeps the run's order), so a caller can
    // ask which pages a passage holds without assuming every page from `page` to `lastPage` is in it.
    const pages = run.map((c) => c.page)
    // Multi-modal search (multimodal.ts): the page image of every chosen chunk in the run, each with
    // the page it shows, so the answer still sees each picture a chosen chunk was read from. A run
    // can hold two chosen chunks (`given.includes`) on pages side by side, and neither loses its
    // picture. A neighbour added only for context brings its words, not its picture.
    const images = run.filter((c) => c.image !== undefined && given.includes(c)).map((c) => c.image!)
    passages.push({
      id: chunk.id,
      file: chunk.file,
      page: Math.min(...pages),
      lastPage: Math.max(...pages),
      pages: [...new Set(pages)],
      text: run.map((c) => c.text).join('\n'),
      ...(images.length === 0 ? {} : { images }),
    })
  }

  return passages
}
