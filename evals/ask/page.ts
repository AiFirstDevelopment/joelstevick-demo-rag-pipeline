// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// The page image `npm run ask` boxes (evals/ask/show.ts): its file, its size and the boxes as ImageMagick draw commands.
// No file or process access here, so the tests can run it as it is.
import type { Box } from '../../demo/src/locate'

/** The page image's file, by the archive's page index: evals/corpus/apollo-lm/pages/n<NNN>.jpg. */
export const pageFile = (page: number) => `evals/corpus/apollo-lm/pages/n${String(page).padStart(3, '0')}.jpg`

/** A JPEG's width and height, read from its first frame header (SOF0-SOF15, not DHT, JPG or DAC). */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.byteLength < 2 || view.getUint16(0) !== 0xffd8) throw new Error('not a JPEG')
  let i = 2
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) throw new Error('not a JPEG frame marker')
    // A marker may be preceded by any number of 0xFF fill bytes.
    while (bytes[i + 1] === 0xff && i + 10 < bytes.length) i++
    const marker = bytes[i + 1]
    const length = view.getUint16(i + 2)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) }
    }
    i += 2 + length
  }
  throw new Error('no JPEG frame header')
}

/** ImageMagick's draw commands: one rectangle a box, its corners inclusive (the fill and stroke are set before them). */
export function drawCommands(boxes: Box[]): string[] {
  return boxes.flatMap((b) => ['-draw', `rectangle ${b.x},${b.y} ${b.x + b.w - 1},${b.y + b.h - 1}`])
}
