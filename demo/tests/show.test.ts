// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// `npm run ask -- ... --show`: the boxes the vision model returns (demo/src/locate.ts) and how they are drawn
// (evals/ask/page.ts). Only the pure parts: no model is called and ImageMagick is not run.
import { describe, expect, it } from 'vitest'
import { parseAskArgs } from '../../evals/ask/format'
import { drawCommands, jpegSize, pageFile } from '../../evals/ask/page'
import { around, clipBoxes, MAX_BOXES, type Box } from '../src/locate'

const box = (x: number, y: number, w: number, h: number, label = 'part'): Box => ({ label, x, y, w, h })

describe('clipBoxes', () => {
  it('keeps a box inside the image as it is', () => {
    expect(clipBoxes([box(430, 278, 76, 96, 'K7')], 1200, 1533)).toEqual([box(430, 278, 76, 96, 'K7')])
  })

  it('cuts a box at the image edges', () => {
    expect(clipBoxes([box(-20, -10, 100, 50)], 1200, 1533)).toEqual([box(0, 0, 80, 40)])
    expect(clipBoxes([box(1150, 1500, 100, 100)], 1200, 1533)).toEqual([box(1150, 1500, 50, 33)])
  })

  it('rounds fractional pixels', () => {
    expect(clipBoxes([box(10.4, 20.6, 30.2, 40.5)], 1200, 1533)).toEqual([box(10, 21, 31, 40)])
  })

  it('drops a box with no area left', () => {
    expect(clipBoxes([box(1300, 10, 50, 50), box(10, 10, 0, 20), box(10, 10, 20, -5)], 1200, 1533)).toEqual([])
  })

  it('keeps at most MAX_BOXES, the first ones', () => {
    const many = Array.from({ length: MAX_BOXES + 2 }, (_, k) => box(k * 10, 0, 5, 5, `b${k}`))
    expect(clipBoxes(many, 1200, 1533).map((b) => b.label)).toEqual(many.slice(0, MAX_BOXES).map((b) => b.label))
  })

  it('makes a missing label a string', () => {
    expect(clipBoxes([{ x: 1, y: 1, w: 2, h: 2 } as Box], 10, 10)[0].label).toBe('')
  })
})

describe('around', () => {
  it('is null with no boxes', () => {
    expect(around([], 1200, 1533, 120)).toBeNull()
  })

  it('holds every box, widened by the margin', () => {
    expect(around([box(430, 278, 76, 96), box(410, 380, 110, 90)], 1200, 1533, 120)).toEqual({ label: 'zoom', x: 290, y: 158, w: 350, h: 432 })
  })

  it('stays inside the image', () => {
    expect(around([box(10, 20, 30, 40), box(1150, 1500, 40, 30)], 1200, 1533, 120)).toEqual({ label: 'zoom', x: 0, y: 0, w: 1200, h: 1533 })
  })
})

// The smallest JPEG header jpegSize reads: SOI, an APP0 segment to skip, a DHT segment to skip, then SOF0.
function jpeg(width: number, height: number, sof = 0xc0): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
    0xff, 0xc4, 0x00, 0x04, 0x00, 0x00,
    0xff, sof, 0x00, 0x0b, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xd9,
  ])
}

describe('jpegSize', () => {
  it('reads the width and height from the frame header, skipping other segments', () => {
    expect(jpegSize(jpeg(1200, 1533))).toEqual({ width: 1200, height: 1533 })
  })

  it('reads a progressive frame header (SOF2) too', () => {
    expect(jpegSize(jpeg(640, 480, 0xc2))).toEqual({ width: 640, height: 480 })
  })

  it('reads a slice of a larger buffer from its own start', () => {
    const inner = jpeg(1200, 1533)
    const outer = new Uint8Array(inner.length + 7)
    outer.set(inner, 7)
    expect(jpegSize(outer.subarray(7))).toEqual({ width: 1200, height: 1533 })
  })

  it('skips fill bytes before a marker', () => {
    const plain = jpeg(1200, 1533)
    const filled = new Uint8Array([...plain.slice(0, 2), 0xff, 0xff, ...plain.slice(2)])
    expect(jpegSize(filled)).toEqual({ width: 1200, height: 1533 })
  })

  it('refuses what is not a JPEG', () => {
    expect(() => jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]))).toThrow('not a JPEG')
    expect(() => jpegSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xd9]))).toThrow('no JPEG frame header')
  })
})

describe('drawCommands', () => {
  it('draws one rectangle a box, its far corner inclusive', () => {
    expect(drawCommands([box(430, 278, 76, 96), box(0, 0, 1, 1)])).toEqual(['-draw', 'rectangle 430,278 505,373', '-draw', 'rectangle 0,0 0,0'])
  })

  it('draws nothing for no boxes', () => {
    expect(drawCommands([])).toEqual([])
  })
})

describe('pageFile', () => {
  it('names the page image by its three-digit index', () => {
    expect(pageFile(200)).toBe('evals/corpus/apollo-lm/pages/n200.jpg')
    expect(pageFile(39)).toBe('evals/corpus/apollo-lm/pages/n039.jpg')
  })
})

describe('parseAskArgs with --show', () => {
  it('sets show only when asked', () => {
    expect(parseAskArgs(['q', '--show'])).toEqual({ question: 'q', modes: ['multimodal'], show: true })
    expect('show' in parseAskArgs(['q'])).toBe(false)
  })

  it('takes --show anywhere, with --mode or --all', () => {
    expect(parseAskArgs(['--show', 'which', 'relay?', '--mode', 'reading'])).toEqual({ question: 'which relay?', modes: ['reading'], show: true })
    expect(parseAskArgs(['q', '--all', '--show']).show).toBe(true)
  })
})
