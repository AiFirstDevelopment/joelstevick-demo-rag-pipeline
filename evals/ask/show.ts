// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// `npm run ask -- "<question>" --show`: after the answer, the page it cites, with the parts it names boxed.
// The boxes come from the vision model (demo/src/locate.ts); ImageMagick (`magick`, as evals/multimodal/fetch.mjs
// needs) draws them on the page image and cuts a zoomed copy. Both PNGs go to evals/runs/show/ (gitignored);
// the zoom is the one shown, drawn in the terminal itself in iTerm2, its path printed elsewhere.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { around, type Box } from '../../demo/src/locate'
import { drawCommands, pageFile } from './page'

const OUT = 'evals/runs/show'
const HIGHLIGHT = '#ffcc00'

/**
 * Draws the boxes on the page and writes the full page and a zoom (3x, 120 px around the boxes). Returns both paths;
 * no zoom when the boxes cover more than half the page, where the full page is the better picture.
 */
export function drawHighlight(page: number, size: { width: number; height: number }, boxes: Box[], stamp: string): { full: string; zoom: string | null } {
  mkdirSync(OUT, { recursive: true })
  const source = pageFile(page)
  const { width, height } = size
  const full = `${OUT}/${stamp}-n${page}.png`
  const style = ['-fill', `${HIGHLIGHT}40`, '-stroke', HIGHLIGHT, '-strokewidth', '5']
  // The page is grey; colour it so the yellow shows.
  execFileSync('magick', [source, '-colorspace', 'sRGB', ...style, ...drawCommands(boxes), full])
  const area = around(boxes, width, height, 120)
  if (area === null || area.w * area.h > (width * height) / 2) return { full, zoom: null }
  const zoom = `${OUT}/${stamp}-n${page}-zoom.png`
  execFileSync('magick', [full, '-crop', `${area.w}x${area.h}+${area.x}+${area.y}`, '+repage', '-resize', '300%', zoom])
  return { full, zoom }
}

/**
 * iTerm2's inline image escape (OSC 1337), so the picture is drawn in the terminal; `null` outside iTerm2. `size` (the
 * file's bytes) is optional in iTerm2; xterm.js's image addon, which reads the same escape, requires it.
 */
export function inlineImage(path: string, widthCells: number): string | null {
  if (process.env.TERM_PROGRAM !== 'iTerm.app') return null
  const bytes = readFileSync(path)
  return `\x1b]1337;File=inline=1;size=${bytes.length};width=${widthCells};preserveAspectRatio=1:${bytes.toString('base64')}\x07`
}
