// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

/**
 * Multi-modal search: answering from scanned pages, diagrams and tables, not only from text.
 *
 * A PDF's text layer holds the words of a page. A scan has none, and OCR (reading the letters off
 * the image) turns a labelled schematic into a scatter of words that no longer say which box a
 * label belongs to, or which value sits in which row of a table. Multi-modal search adds two
 * steps to the pipeline, one at each end:
 *
 *   1. Ingest. A vision model reads each page image (`readPage`): it writes out the page's text,
 *      each table row by row, and describes each diagram in words: its components, their labels,
 *      and what connects to what. That text (`readingText`) is chunked and embedded exactly as a
 *      PDF page's text is (chunks.ts, bge-m3), so keyword and vector search work on it unchanged.
 *      Each chunk keeps a reference to its page image (`Chunk.image`) when the page held a diagram
 *      or a table.
 *
 *   2. Answer. Retrieval and the rerank are the pipeline's own (retrieval.ts, models.ts). When a
 *      chunk the answer is written from points to a page image, the image itself is sent to the
 *      answer model with the passages (`picturesFor`, `answer` in models.ts), so it can read
 *      what the description left out. The answer cites passages as before, and every sentence is
 *      checked in code as before (check.ts): an id it was not given, or a figure no cited passage
 *      states, and the sentence is not shown.
 *
 * `askPages` runs the stages in order over pages held in memory, for the eval harness
 * (evals/multimodal/run.ts) and the tests (demo/tests/multimodal.test.ts). It has no mode of its
 * own: what it is given decides. Pages whose text is the archive's OCR and that carry no image
 * give the eval's text-only baseline; the vision model's readings without their images give its
 * reading mode; the readings with their images give multi-modal.
 */
import { checkUnits, uncited, units, type Counts, type RawUnit } from './check'
import { chunkPage } from './chunks'
import { answer, rerank, type Claude, type ClaudeStream, type Embed, type Image, type LabelledImage, type Vector } from './models'
import { fuseKeywordAndVector, type Chunk } from './retrieval'
import { widen } from './widen'

/** The vision model that reads each page at ingest: the most capable, since a misread label is wrong in every answer after it. */
export const VISION_MODEL = 'claude-opus-5-5'

/** What the vision model read on one page. */
export interface PageReading {
  /** The page's running text, in reading order, headings and captions included. */
  text: string
  /** Each table, written out one row per line: "row label | column: value | column: value". */
  tables: string[]
  /** Each diagram or picture, described in words. */
  diagrams: { title: string; description: string }[]
}

/**
 * The vision model's instructions. The description is what search will find and what the answer
 * cites, so it must hold every label as printed (search matches words) and say how the parts
 * connect (a question asks "what does X feed"). Figures exactly as printed, because the check
 * compares the answer's figures with the passage's as text.
 */
const READING_RULES = `You read one scanned page of a technical manual and write down everything on it as text, for a search index.
- text: the page's running text, headings and figure or table captions, in reading order. Leave out the running header and footer (document number, handbook title, page number, dates).
- tables: each table on the page, as its caption on the first line, then one line per row: the row's label, then "column name: value" for each cell, separated by " | ". Repeat a row group's heading in the label of each row under it.
- diagrams: each diagram, schematic, drawing or chart. title: its figure caption. description: every component, box and part shown, with its label exactly as printed; what is connected to what, and in which direction signals or fluids flow; every number, setting, note and legend entry on it. Write full sentences, one fact each.
Copy words, figures, units and part numbers exactly as printed. Do not guess at what is not legible; leave it out.`

/** The reading's shape, as the structured-output schema the vision call answers in. */
const READING_SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    tables: { type: 'array', items: { type: 'string' } },
    diagrams: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' } }, required: ['title', 'description'], additionalProperties: false },
    },
  },
  required: ['text', 'tables', 'diagrams'],
  additionalProperties: false,
}

/**
 * INGEST · one page image read into text by the vision model. Throws when the call fails or the
 * reply is not a reading, so the ingest script stops rather than caching a half-read page.
 */
export async function readPage(claude: Claude, image: Image, label: string): Promise<PageReading> {
  const reply = (await claude({
    model: VISION_MODEL,
    system: READING_RULES,
    // The picture goes first, labelled; then the instruction (`userContent` in models.ts).
    images: [{ label, image }],
    user: 'Read this page.',
    schema: READING_SCHEMA,
    // A dense schematic's description runs to a few thousand tokens, after the model's thinking.
    maxTokens: 16_000,
    timeoutMs: 300_000,
  })) as PageReading

  // Structured output guarantees the shape; this guards a scripted or changed model all the same.
  if (typeof reply?.text !== 'string' || !Array.isArray(reply.tables) || !Array.isArray(reply.diagrams)) throw new Error(`not a page reading: ${JSON.stringify(reply).slice(0, 200)}`)
  return reply
}

/**
 * A reading as one text, the way a PDF page's text is: the running text, then each table, then
 * each diagram under its title. This is what is chunked, embedded and searched, and what the
 * answer's passages quote. The paragraph breaks between parts let `chunkPage` cut at a part's end.
 */
export function readingText(reading: PageReading): string {
  return [
    reading.text.trim(),
    ...reading.tables.map((table) => `Table: ${table.trim()}`),
    ...reading.diagrams.map((diagram) => `Diagram: ${diagram.title.trim()}\n${diagram.description.trim()}`),
  ]
    .filter((part) => part.length > 0)
    .join('\n\n')
}

/** Whether the answer should see the page itself: it holds a diagram or a table, where the words alone lose the layout. */
export const pictured = (reading: PageReading) => reading.diagrams.length > 0 || reading.tables.length > 0

/** One page ready to index: its place, its text (read by the vision model, or OCR), and its image when the answer should see it. */
export interface Page {
  file: string
  page: number
  text: string
  image?: string
}

/**
 * INGEST · every page cut into chunks (chunks.ts), each carrying its page's image reference.
 *
 * An id is `p<page>-<n>`, which the answer's citation markers can copy and check.ts can read back
 * (`[p200-1]`). `seq` counts on through each file, as the Worker stores it, so `widen` can join a
 * chosen chunk with its neighbours. The pages are numbered in page order whatever order they come
 * in (the corpus's pages.json lists them by kind: diagrams, then tables, then text), so the chunk
 * after a page's last is the next page's first; `widen` then joins only pages that adjoin.
 */
export function pageChunks(pages: Page[]): Chunk[] {
  const seqs = new Map<string, number>()
  // A copy sorted by page number; `sort` keeps pages with the same number in the order given.
  const inOrder = [...pages].sort((a, b) => a.page - b.page)
  return inOrder.flatMap((page) =>
    chunkPage(page.text).map((text, i) => {
      const seq = seqs.get(page.file) ?? 0
      seqs.set(page.file, seq + 1)
      // The image, when there is one, is stored with the page it shows (`PageImage`).
      return { id: `p${page.page}-${i + 1}`, file: page.file, page: page.page, text, seq, ...(page.image === undefined ? {} : { image: { ref: page.image, page: page.page } }) }
    }),
  )
}

/** The index of a set of pages: every chunk, and each chunk's vector when there is an embedding model. */
export interface PageIndex {
  chunks: Chunk[]
  vectors: Map<string, Vector>
}

/**
 * INGEST · the chunks embedded with the pipeline's own embedding model (bge-m3 through `Embed`),
 * 50 texts a call. Without a model the index has no vectors and search is BM25 alone, as the
 * Worker's is without Workers AI.
 */
export async function indexPages(pages: Page[], embed?: Embed): Promise<PageIndex> {
  const chunks = pageChunks(pages)
  const vectors = new Map<string, Vector>()
  if (embed !== undefined) {
    for (let i = 0; i < chunks.length; i += 50) {
      const part = chunks.slice(i, i + 50)
      const values = await embed(part.map((chunk) => chunk.text))
      part.forEach((chunk, j) => vectors.set(chunk.id, values[j]))
    }
  }
  return { chunks, vectors }
}

/** How alike two vectors are in direction, from -1 to 1: the measure the Vectorize index uses (cosine). */
export function cosine(a: Vector, b: Vector): number {
  let dot = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    aa += a[i] * a[i]
    bb += b[i] * b[i]
  }
  return dot / (Math.sqrt(aa * bb) || 1)
}

/**
 * The ids of the `topK` chunks nearest the question's vector, best first. The Worker asks
 * Vectorize; a few hundred chunks in memory are searched by comparing with each one, which gives
 * the same ranking.
 */
export function nearest(index: PageIndex, values: Vector, topK: number): string[] {
  return [...index.vectors.entries()]
    .map(([id, vector]) => ({ id, score: cosine(values, vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((hit) => hit.id)
}

/**
 * The pages a passage's text came from: a widened passage lists them (`pages`, set by widen.ts);
 * a chunk that was not widened is its one page. The eval reads it to ask whether a cited passage
 * holds the page a question's answer is on.
 */
export const passagePages = (chunk: Chunk): number[] => chunk.pages ?? [chunk.page]

/**
 * At most this many page images go with one answer. An image costs one input token per 28 × 28
 * pixel tile: ceil(width / 28) × ceil(height / 28). The corpus's page scans are 1,200 pixels wide
 * and 1,524 to 1,554 tall, within the answer model's limits (2,576 pixels on the long edge, 4,784
 * tokens), so each is sent as it is: 43 tiles across (ceil(1200 / 28)) by 55 or 56 down
 * (ceil(1524 / 28) = 55, ceil(1554 / 28) = 56), 2,365 to 2,408 tokens. Three pages are at most
 * about 7,200 tokens, and three diagrams are more than one question needs.
 */
export const MAX_PICTURES = 3

/**
 * ANSWER · the page images to send with these passages: the image of each page a passage was read
 * from, when that page holds a diagram or a table, once each, in the passages' order (the
 * reranker's, best first), at most MAX_PICTURES. A widened passage carries a list (`images`, one
 * per chosen chunk in it with a picture, set by widen.ts); a passage that was not widened carries
 * its chunk's one `image`. Each picture's `page` is the page its image shows (`PageImage.page`),
 * not the passage's first page, which after widening may be another.
 */
export function picturesFor(given: Chunk[]): { image: string; file: string; page: number }[] {
  const pictures: { image: string; file: string; page: number }[] = []
  for (const chunk of given) {
    // The passage's images: its list when widened, else its one image, else none.
    for (const image of chunk.images ?? (chunk.image === undefined ? [] : [chunk.image])) {
      // This page's image is already going: nothing to add.
      if (pictures.some((picture) => picture.image === image.ref)) continue
      pictures.push({ image: image.ref, file: chunk.file, page: image.page })
      if (pictures.length === MAX_PICTURES) return pictures
    }
  }
  return pictures
}

/** The candidate pool, as in the Worker (app.ts POOL): what the reranker reads. */
export const POOL = 48

/** What the models are for a multi-modal ask; the suite scripts every one (tests/support/scripted.ts). */
export interface PageModels {
  claude: Claude
  stream: ClaudeStream
  embed?: Embed
  /** A page image's bytes from its reference: read from disk by the eval, from a test's table in the suite. */
  image: (ref: string) => Promise<Image>
}

/** One ask's result: what was shown, and every stage's output, for the eval to score. */
export interface PageAnswer {
  /** The checked answer as shown: prose, then "- " lines; empty when nothing passed. */
  answer: string
  /** Why nothing, or not everything, was shown: a check's reason, or null when the whole answer passed. */
  refused: 'empty' | 'uncited' | 'ungrounded' | 'overlong' | null
  /** The model's reply as written, its citation markers in it. */
  raw: string
  /** The candidate pool, the passages the answer was given, and those it cited. */
  pool: Chunk[]
  given: Chunk[]
  cited: Chunk[]
  /** The page images sent with the passages. */
  pictures: { image: string; file: string; page: number }[]
}

/**
 * The ask, over pages in memory: the Worker's stages (app.ts `answering`) in the same order.
 *
 *   ASK 3-4  retrieval: BM25 and the nearest vectors, fused by reciprocal rank (retrieval.ts);
 *   ASK 5    rerank (Claude Haiku) and widen (each chosen chunk's neighbours);
 *   ASK 6    the page images of the given passages that came from a diagram or a table;
 *   ASK 6-7  the answer (Claude Sonnet) from the passages and those images, then each sentence
 *            and list line checked in code, in order, stopping at the first that fails.
 *
 * The Worker checks each unit as the stream delivers it; here the reply is read whole first and
 * then checked unit by unit, with the same `units` and `checkUnits` and the same rule for a
 * sentence without ids of its own (held, and checked with the next cited one). The verdict is the
 * same; only the timing differs, which the eval does not measure here.
 */
export async function askPages(question: string, index: PageIndex, models: PageModels): Promise<PageAnswer> {
  // ASK 3-4 · retrieval: the question's nearest chunks by meaning (when there are vectors), fused with BM25.
  let near: string[] = []
  if (models.embed !== undefined && index.vectors.size > 0) {
    const [values] = await models.embed([question])
    near = nearest(index, values, POOL)
  }
  const pool = fuseKeywordAndVector(index.chunks, question, POOL, near)

  // Nothing matched: nothing to answer from.
  if (pool.length === 0) return { answer: '', refused: 'empty', raw: '', pool, given: [], cited: [], pictures: [] }

  // ASK 5 · the reranker orders the pool and keeps the best; each kept chunk is widened by its neighbours.
  const given = widen(await rerank(models.claude, question, pool), index.chunks)

  // ASK 6 · the page images that go with those passages, each labelled with the page it shows.
  const pictures = picturesFor(given)
  const images: LabelledImage[] = await Promise.all(
    pictures.map(async (picture) => ({ label: `Image of ${picture.file}, page ${picture.page}:`, image: await models.image(picture.image) })),
  )

  // ASK 6-7 · the answer, read whole, then checked unit by unit.
  let raw = ''
  for await (const piece of answer(models.stream, question, given, images)) raw += piece

  // Each unit, in order: a sentence without ids waits for the next cited one; the first group to
  // fail its check ends the answer there, and what passed before it is what is shown.
  const shown: { kind: RawUnit['kind']; text: string }[] = []
  const cited = new Set<Chunk>()
  const counts: Counts = { prose: 0, items: 0 }
  const held: RawUnit[] = []
  let refused: PageAnswer['refused'] = null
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

  // The answer as shown: prose sentences joined, list items each on a "- " line.
  const prose = shown.filter((unit) => unit.kind !== 'item').map((unit) => unit.text).join(' ')
  const items = shown.filter((unit) => unit.kind === 'item').map((unit) => `- ${unit.text}`)
  return { answer: [prose, ...items].filter(Boolean).join('\n'), refused, raw, pool, given, cited: [...cited], pictures }
}
