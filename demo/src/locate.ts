// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

/**
 * Where on the page the answer is: after an answer passes its check, the vision model is shown the cited page again,
 * with the question and the answer, and returns a box around each part the answer names (a relay and its label, a
 * table row, a valve). The box is in the page image's own pixels, so it can be drawn on that image as it is.
 *
 * The archive's OCR cannot do this on a diagram: for page 200 it has no "K7" and only scattered words of the label
 * MANUAL DES ENG START, so there is nothing to box. The model reads the picture, so it can point at the coil as well
 * as at the label.
 */
import { VISION_MODEL } from './multimodal'
import type { Claude, Image } from './models'

/** One part the answer names, boxed in the page image's pixels (top-left origin). */
export interface Box {
  label: string
  x: number
  y: number
  w: number
  h: number
}

/** How many parts are boxed at most: an answer about one relay names two or three, never a whole page. */
export const MAX_BOXES = 4

const LOCATE_RULES = `You are shown one page of a technical handbook, a question about it and the answer that was given.
Put a box around each part of the page the answer names or relies on: a component and its label, a table row, a value.
- Boxes are in the image's own pixels, top-left origin; the image's size is given. Each box fits tightly around its part.
- At most ${MAX_BOXES} boxes. Box only what is on this page; if the answer's part is not on it, return no boxes.
- label is a few words naming the part, as the page names it.`

const LOCATE_SCHEMA = {
  type: 'object',
  properties: {
    boxes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          x: { type: 'integer' },
          y: { type: 'integer' },
          w: { type: 'integer' },
          h: { type: 'integer' },
        },
        required: ['label', 'x', 'y', 'w', 'h'],
        additionalProperties: false,
      },
    },
  },
  required: ['boxes'],
  additionalProperties: false,
}

/**
 * The boxes for one answer on one page. `size` is the image's width and height in pixels: the model is told them, and
 * every box is clipped to them, so a box can always be drawn. A box with no area after clipping is dropped.
 */
export async function locateParts(
  claude: Claude,
  page: { image: Image; label: string; width: number; height: number },
  question: string,
  answer: string,
): Promise<Box[]> {
  const reply = (await claude({
    model: VISION_MODEL,
    system: LOCATE_RULES,
    images: [{ label: page.label, image: page.image }],
    user: `The image is ${page.width} x ${page.height} pixels.\nQuestion: ${question}\nAnswer: ${answer}`,
    schema: LOCATE_SCHEMA,
    maxTokens: 4_000,
    timeoutMs: 120_000,
  })) as { boxes?: Box[] }
  return clipBoxes(reply?.boxes ?? [], page.width, page.height)
}

/** Keeps each box inside the image, drops one with no area left, and keeps the first `MAX_BOXES`. */
export function clipBoxes(boxes: Box[], width: number, height: number): Box[] {
  const kept: Box[] = []
  for (const box of boxes) {
    const x = Math.max(0, Math.round(box.x))
    const y = Math.max(0, Math.round(box.y))
    const right = Math.min(width, Math.round(box.x + box.w))
    const bottom = Math.min(height, Math.round(box.y + box.h))
    if (right > x && bottom > y) kept.push({ label: String(box.label ?? ''), x, y, w: right - x, h: bottom - y })
    if (kept.length === MAX_BOXES) break
  }
  return kept
}

/** The smallest rectangle holding every box, widened by `margin` pixels and kept inside the image: what to zoom to. */
export function around(boxes: Box[], width: number, height: number, margin: number): Box | null {
  if (boxes.length === 0) return null
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - margin)
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - margin)
  const right = Math.min(width, Math.max(...boxes.map((b) => b.x + b.w)) + margin)
  const bottom = Math.min(height, Math.max(...boxes.map((b) => b.y + b.h)) + margin)
  return { label: 'zoom', x, y, w: right - x, h: bottom - y }
}
