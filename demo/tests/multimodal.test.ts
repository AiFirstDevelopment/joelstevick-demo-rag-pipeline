// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Multi-modal search (demo/src/multimodal.ts), with scripted models and the cached page readings:
// nothing here calls Anthropic or Workers AI.
import { describe, expect, it } from 'vitest'
import casesText from '../../evals/multimodal/cases.jsonl?raw'
import pagesList from '../../evals/corpus/apollo-lm/pages.json'
import readingsFile from '../../evals/corpus/apollo-lm/readings.json'
import { ANSWER_MODEL, claudeStreamFor, PICTURE_RULES, userContent, type Claude, type ClaudeStream, type Image } from '../src/models'
import {
  askPages, indexPages, MAX_PICTURES, pageChunks, passagePages, pictured, picturesFor, readingText, readPage, VISION_MODEL, type Page, type PageReading,
} from '../src/multimodal'
import type { Chunk } from '../src/retrieval'
import { widen } from '../src/widen'
import { factsMet, mentions, passes } from '../../evals/multimodal/score'
import { claude as scriptedClaude, embed, stream as scriptedStream } from '../../tests/support/scripted'

const readings = (readingsFile as { model: string; pages: Record<string, { reading: PageReading }> }).pages
const pages = pagesList as { n: number; kind: 'diagram' | 'table' | 'text'; image: string }[]

// The corpus as the eval builds it: each page's cached reading, with its image when it holds a diagram or a table.
const visionPages: Page[] = pages.map((page) => ({
  file: 'apollo-lm-handbook', page: page.n, text: readingText(readings[page.n].reading), ...(pictured(readings[page.n].reading) ? { image: page.image } : {}),
}))

// A stand-in picture: the tests check which pages are sent, not their bytes.
const PICTURE: Image = { mediaType: 'image/jpeg', data: 'AAAA' }
const image = async () => PICTURE

// The scripted answer stream, recording what each call was sent.
function recording() {
  const sent: Parameters<ClaudeStream>[0][] = []
  const stream: ClaudeStream = (request) => {
    sent.push(request)
    return scriptedStream(request)
  }
  return { sent, stream }
}

describe('ingest: a page image read into text', () => {
  const reading: PageReading = {
    text: 'Figure 2.4-10. Helium Pressure Regulator Assembly',
    tables: ['Table 2.5-1. Circuit Breaker Characteristics\nTransient voltage recovery time | value: 170 milliseconds'],
    diagrams: [{ title: 'Figure 2.4-10', description: 'The outlet of the secondary regulator passes through a FLOW LIMITER.' }],
  }

  it('sends the page image, labelled, to the vision model, and returns its reading', async () => {
    const asked: Parameters<Claude>[0][] = []
    const vision: Claude = async (request) => (asked.push(request), reading)
    expect(await readPage(vision, PICTURE, 'Page 412:')).toEqual(reading)
    expect(asked[0].model).toBe(VISION_MODEL)
    expect(asked[0].images).toEqual([{ label: 'Page 412:', image: PICTURE }])
    expect(asked[0].schema).toMatchObject({ required: ['text', 'tables', 'diagrams'] })
  })

  it('refuses a reply that is not a reading, so a half-read page is never cached', async () => {
    await expect(readPage(async () => ({ text: 'only text' }), PICTURE, 'Page 1:')).rejects.toThrow(/not a page reading/)
  })

  it('writes the reading as one text: the page text, each table, then each diagram under its title', () => {
    expect(readingText(reading)).toBe(
      'Figure 2.4-10. Helium Pressure Regulator Assembly\n\nTable: Table 2.5-1. Circuit Breaker Characteristics\nTransient voltage recovery time | value: 170 milliseconds\n\nDiagram: Figure 2.4-10\nThe outlet of the secondary regulator passes through a FLOW LIMITER.',
    )
    expect(pictured(reading)).toBe(true)
    expect(pictured({ text: 'prose', tables: [], diagrams: [] })).toBe(false)
  })

  it('cuts pages into chunks with ids the citations can carry, each keeping its page image', () => {
    const chunks = pageChunks([
      { file: 'f', page: 200, text: 'A diagram. '.repeat(120), image: 'pages/n200.jpg' },
      { file: 'f', page: 348, text: 'Plain text.' },
    ])
    expect(chunks.map((chunk) => chunk.id)).toEqual(['p200-1', 'p200-2', 'p348-1'])
    expect(chunks.map((chunk) => chunk.seq)).toEqual([0, 1, 2])
    expect(chunks.map((chunk) => chunk.image)).toEqual([{ ref: 'pages/n200.jpg', page: 200 }, { ref: 'pages/n200.jpg', page: 200 }, undefined])
  })

  it('numbers chunks in page order, whatever order the pages come in', () => {
    // pages.json lists the corpus by kind, so page 715 (a table) comes before page 196 (text).
    const chunks = pageChunks([
      { file: 'f', page: 715, text: 'Lights.' },
      { file: 'f', page: 196, text: 'Pulse mode.' },
      { file: 'f', page: 200, text: 'Relays.' },
    ])
    expect(chunks.map((chunk) => [chunk.id, chunk.seq])).toEqual([['p196-1', 0], ['p200-1', 1], ['p715-1', 2]])
  })

  it('widens only within a page or onto the page next to it, never across a gap in the pages', () => {
    const all = pageChunks([
      { file: 'f', page: 184, text: 'Block diagram.' },
      { file: 'f', page: 200, text: 'Sheet one.' },
      { file: 'f', page: 201, text: 'Sheet two.' },
      { file: 'f', page: 340, text: 'Something else.' },
    ])
    const byId = (id: string) => all.find((chunk) => chunk.id === id) as Chunk
    // p200-1's neighbours by seq are p184-1 and p201-1: only page 201 adjoins page 200.
    const [widened] = widen([byId('p200-1')], all)
    expect(widened.text).toBe('Sheet one.\nSheet two.')
    expect([widened.page, widened.lastPage]).toEqual([200, 201])
    // Two given chunks next to each other by seq but 140 pages apart stay two passages.
    expect(widen([byId('p201-1'), byId('p340-1')], all).map((passage) => passage.id)).toEqual(['p201-1', 'p340-1'])
    expect(widen([byId('p340-1')], all)[0].text).toBe('Something else.')
  })

  it('has every page of the corpus read and cached, so no run or test calls the vision model', () => {
    expect(pages).toHaveLength(40)
    for (const page of pages) {
      const cached = readings[page.n]?.reading
      expect(cached, `page ${page.n}`).toBeDefined()
      // Every diagram page was read with a diagram, and every table page with a table: the answer is sent their pictures.
      if (page.kind === 'diagram') expect(cached.diagrams.length, `page ${page.n}`).toBeGreaterThan(0)
      if (page.kind === 'table') expect(cached.tables.length, `page ${page.n}`).toBeGreaterThan(0)
    }
  })
})

describe('answer: page images go with the passages', () => {
  it('sends the plain prompt as a string, and pictures as labelled image blocks before it', () => {
    expect(userContent('Question: q')).toBe('Question: q')
    expect(userContent('Question: q', [{ label: 'Image of f, page 200:', image: PICTURE }])).toEqual([
      { type: 'text', text: 'Image of f, page 200:' },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
      { type: 'text', text: 'Question: q' },
    ])
  })

  it('puts the pictures into the streamed Messages API request', async () => {
    const bodies: { messages: { content: unknown }[] }[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)))
      return new Response('event: message_stop\ndata: {"type":"message_stop"}\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
    }) as typeof fetch
    try {
      for await (const _ of claudeStreamFor('test-key')({ model: ANSWER_MODEL, system: 's', user: 'Question: q', maxTokens: 10, timeoutMs: 1000, images: [{ label: 'Image:', image: PICTURE }] })) void _
    } finally {
      globalThis.fetch = realFetch
    }
    expect(bodies[0].messages[0].content).toEqual(userContent('Question: q', [{ label: 'Image:', image: PICTURE }]))
  })

  it('picks each pictured page once, best passage first, at most MAX_PICTURES', () => {
    const chunk = (id: string, page: number, image?: string): Chunk => ({ id, file: 'f', page, text: id, ...(image ? { image: { ref: image, page } } : {}) })
    const given = [chunk('p1-1', 1, 'n1.jpg'), chunk('p2-1', 2), chunk('p1-2', 1, 'n1.jpg'), chunk('p3-1', 3, 'n3.jpg'), chunk('p4-1', 4, 'n4.jpg'), chunk('p5-1', 5, 'n5.jpg')]
    expect(picturesFor(given).map((picture) => picture.page)).toEqual([1, 3, 4])
    expect(MAX_PICTURES).toBe(3)
  })

  it('keeps the chosen chunk page image when widen joins it with its neighbours', () => {
    const all = pageChunks([{ file: 'f', page: 7, text: 'One. '.repeat(400), image: 'n7.jpg' }])
    const [widened] = widen([all[1]], all)
    expect(widened.lastPage).toBe(7)
    expect(widened.text.length).toBeGreaterThan(all[1].text.length)
    expect(widened.images).toEqual([{ ref: 'n7.jpg', page: 7 }])
  })

  it('keeps both pictures when two chosen chunks on adjacent pages join into one passage', () => {
    const all = pageChunks([
      { file: 'f', page: 200, text: 'One. '.repeat(400), image: 'n200.jpg' },
      { file: 'f', page: 201, text: 'Two. '.repeat(400), image: 'n201.jpg' },
    ])
    // The last chunk of page 200 and the first of page 201, both chosen: one passage, two pictures.
    const last200 = all.filter((chunk) => chunk.page === 200).at(-1)!
    const first201 = all.find((chunk) => chunk.page === 201)!
    const passages = widen([last200, first201], all)
    expect(passages).toHaveLength(1)
    expect(passages[0].images).toEqual([{ ref: 'n200.jpg', page: 200 }, { ref: 'n201.jpg', page: 201 }])
    expect(picturesFor(passages)).toEqual([
      { image: 'n200.jpg', file: 'f', page: 200 },
      { image: 'n201.jpg', file: 'f', page: 201 },
    ])
    // A neighbour added only for context does not bring its picture: page 201's first chunk alone
    // widens back onto page 200's last, and only page 201's image goes.
    expect(picturesFor(widen([first201], all))).toEqual([{ image: 'n201.jpg', file: 'f', page: 201 }])
  })

  it('labels a widened passage picture with the page the image shows, not the passage first page', () => {
    const all = pageChunks([
      { file: 'f', page: 200, text: 'Sheet one.', image: 'n200.jpg' },
      { file: 'f', page: 201, text: 'Sheet two.', image: 'n201.jpg' },
    ])
    // p201-1 widened back onto page 200: the passage starts on page 200, its image is page 201's.
    const [widened] = widen([all[1]], all)
    expect([widened.id, widened.page, widened.lastPage]).toEqual(['p201-1', 200, 201])
    expect(picturesFor([widened])).toEqual([{ image: 'n201.jpg', file: 'f', page: 201 }])
  })

  it('lists the pages a passage holds, so a cited passage counts only for pages whose text is in it', () => {
    const all = pageChunks([
      { file: 'f', page: 200, text: 'Sheet one.' },
      { file: 'f', page: 201, text: 'Sheet two.' },
      { file: 'f', page: 340, text: 'Something else.' },
    ])
    const [widened] = widen([all[0]], all)
    expect(passagePages(widened)).toEqual([200, 201])
    // A chunk that was not widened is its one page.
    expect(passagePages(all[2])).toEqual([340])
    // Pages 201 and 340 are given together but stay apart: no passage claims the pages between them.
    const passages = widen([all[1], all[2]], all)
    expect(passages.flatMap(passagePages)).toEqual([200, 201, 340])
    expect(passages.some((passage) => passagePages(passage).includes(250))).toBe(false)
  })

  it('answers from a diagram page with its picture, its sentence checked against the passages', async () => {
    const index = await indexPages(visionPages, embed)
    const { sent, stream } = recording()
    const asked = await askPages('Which relay is labelled MANUAL DES ENG START in the descent engine control schematic?', index, { claude: scriptedClaude, stream, embed, image })

    // The picture of every pictured page among the given passages went with the prompt, under the picture rules.
    expect(asked.pictures.length).toBeGreaterThan(0)
    expect(sent[0].images?.map((one) => one.label)).toEqual(asked.pictures.map((p) => `Image of apollo-lm-handbook, page ${p.page}:`))
    expect(sent[0].system).toContain(PICTURE_RULES)
    // The scripted answer quotes its first passage and cites it: shown, and its passage is the cited one.
    expect(asked.refused).toBeNull()
    expect(asked.answer).not.toBe('')
    expect(asked.cited.map((chunk) => chunk.id)).toEqual([asked.given[0].id])
  })

  it('sends no pictures and the plain rules in text-only mode, over the OCR pages', async () => {
    const textPages: Page[] = pages.map((page) => ({ file: 'apollo-lm-handbook', page: page.n, text: `OCR of page ${page.n}: ${readings[page.n].reading.text}` }))
    const { sent, stream } = recording()
    const asked = await askPages('Which DSKY verb selects the pulse mode?', await indexPages(textPages, embed), { claude: scriptedClaude, stream, embed, image })
    expect(asked.pictures).toEqual([])
    expect(sent[0].images).toBeUndefined()
    expect(sent[0].system).not.toContain(PICTURE_RULES)
  })

  it('asks over the reading with no pictures: the same passages as multi-modal, and no image sent', async () => {
    // The eval's middle mode: the vision model's reading, its image references left out.
    const readingPages: Page[] = visionPages.map(({ image: _image, ...page }) => page)
    const question = 'Which relay is labelled MANUAL DES ENG START in the descent engine control schematic?'
    const withPictures = await askPages(question, await indexPages(visionPages, embed), { claude: scriptedClaude, stream: scriptedStream, embed, image })
    const { sent, stream } = recording()
    const withoutPictures = await askPages(question, await indexPages(readingPages, embed), { claude: scriptedClaude, stream, embed, image })
    // Only the pictures differ: the same passages in the same order, with the same text.
    expect(withoutPictures.given.map((chunk) => [chunk.id, chunk.text])).toEqual(withPictures.given.map((chunk) => [chunk.id, chunk.text]))
    expect(withPictures.pictures.length).toBeGreaterThan(0)
    expect(withoutPictures.pictures).toEqual([])
    expect(sent[0].images).toBeUndefined()
    expect(sent[0].system).not.toContain(PICTURE_RULES)
  })

  it('still refuses a figure no cited passage states, picture or not', async () => {
    const index = await indexPages(visionPages, embed)
    const asked = await askPages('What is the relief valve setting? [invent-figure]', index, { claude: scriptedClaude, stream: scriptedStream, embed, image })
    expect(asked.answer).toBe('')
    expect(asked.refused).toBe('ungrounded')
  })

  it('still refuses a citation of a passage it was not given', async () => {
    const index = await indexPages(visionPages, embed)
    const asked = await askPages('What is the tracking light? [cite-unretrieved]', index, { claude: scriptedClaude, stream: scriptedStream, embed, image })
    expect(asked.refused).toBe('uncited')
  })

  it('answers from keywords alone when there is no embedding model', async () => {
    const index = await indexPages(visionPages)
    expect(index.vectors.size).toBe(0)
    const asked = await askPages('What color is the port docking light?', index, { claude: scriptedClaude, stream: scriptedStream, image })
    expect(asked.pool.length).toBeGreaterThan(0)
  })
})

describe('the multi-modal golden set', () => {
  const cases = casesText.split('\n').filter(Boolean).map((line) => JSON.parse(line)) as { id: string; category: string; sources: { page: number }[]; required_facts: { match: string[] }[] }[]

  it('has about 20 picture questions and a few text controls, each on a page of the corpus', () => {
    expect(cases.filter((c) => c.category !== 'text').length).toBeGreaterThanOrEqual(20)
    expect(cases.filter((c) => c.category === 'text').length).toBeGreaterThanOrEqual(3)
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length)
    for (const c of cases) {
      const page = pages.find((p) => p.n === c.sources[0].page)
      expect(page, c.id).toBeDefined()
      // A diagram question is on a diagram page, a table question on a table page, a control on a text page.
      expect(page?.kind, c.id).toBe(c.category)
      expect(c.required_facts.every((f) => f.match.length > 0), c.id).toBe(true)
    }
  })
})

describe('scoring an answer against the golden set', () => {
  it('matches a number only as a whole number, never inside a longer one', () => {
    expect(mentions("Rigel's code is 12.", '12')).toBe(true)
    expect(mentions('The code is 120.', '12')).toBe(false)
    expect(mentions('Revised in 2012.', '12')).toBe(false)
    expect(mentions('Rated 12.5 volts.', '12')).toBe(false)
    expect(mentions('About 0.5 a second.', '5')).toBe(false)
    expect(mentions('About 5 a second.', '5')).toBe(true)
    expect(mentions('Relay K70 opens.', 'K7')).toBe(false)
    expect(mentions('Relay K7 opens.', 'k7')).toBe(true)
  })

  it('matches a figure with its unit, and a word with its plural but not a longer word', () => {
    expect(mentions('The divider receives 128 KPPS.', '128 kpps')).toBe(true)
    expect(mentions('A 115-volt supply.', '115 volt')).toBe(true)
    expect(mentions('A 115 volt supply.', '115-volt')).toBe(true)
    expect(mentions('It draws 44 watts dc.', '44 watt')).toBe(true)
    expect(mentions('A 128-bit word, 4 kpps.', '128 kpps')).toBe(false)
    expect(mentions('It shows fourteen.', 'four')).toBe(false)
    expect(mentions('Two flow limiters.', 'flow limiter')).toBe(true)
  })

  it('reads a beam angle written with degree and minute marks, typographic or plain', () => {
    const facts = [{ fact: '19 degrees', match: ['19°', '19 degree'] }, { fact: '45 minutes', match: ["45'", '45 minute'] }]
    expect(factsMet('Gamma is 19° 45′ 00″.', facts).every((f) => f.met)).toBe(true)
    expect(factsMet(`Gamma is 19° 45' 00".`, facts).every((f) => f.met)).toBe(true)
    // 45 seconds of arc, or 119 degrees, are not the angle.
    expect(factsMet('Gamma is 119° 0\' 45".', facts).map((f) => f.met)).toEqual([false, false])
  })

  it('passes only an answer that states every fact and cites the case page', () => {
    expect(passes('K7.', [{ met: true }], true)).toBe(true)
    expect(passes('K7.', [{ met: true }], false)).toBe(false)
    expect(passes('K7.', [{ met: false }], true)).toBe(false)
    expect(passes('', [], true)).toBe(false)
  })

  it('has every case fact stated by the answer the case was written from', () => {
    // Each case's evidence is the page's own words: a match term that missed it would fail every answer.
    const cases = casesText.split('\n').filter(Boolean).map((line) => JSON.parse(line)) as { id: string; sources: { evidence: string }[]; required_facts: { fact: string; match: string[] }[] }[]
    for (const c of cases) for (const f of c.required_facts) expect(f.match.some((term) => mentions(`${f.fact}`, term) || mentions(c.sources[0].evidence, term)), `${c.id}: ${f.fact}`).toBe(true)
  })
})
