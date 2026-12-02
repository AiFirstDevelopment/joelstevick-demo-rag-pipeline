// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Fills the local demo Worker (`npm run local`) with PDFs, the way the demo page does:
//
//   npm run local:seed -- examples/pdfs/*.pdf
//
// It creates a local demo through the Worker's own route, reads each PDF's text page by page with pdf.js (as the page
// does in the browser), uploads it through the Worker's upload route, and prints the demo's sign-in key. The consent
// page asks for that key once when Claude Code or the search loop connects. Running it again gives the same demo a
// new key; a PDF it already holds is skipped.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

/** The local Worker; nothing here talks to any other address. */
export const LOCAL = process.env.LOCAL_URL ?? 'http://localhost:8787'

/** One PDF's pages as the demo page sends them: each page's text, its runs of spaces collapsed; empty pages left out. */
async function pagesOf(path: string) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise
  const pages: { page: number; text: string }[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent()
    const text = content.items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '')).join('')
      .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()
    pages.push({ page: n, text })
  }
  return { page_count: pdf.numPages, pages: pages.filter((p) => p.text !== '') }
}

async function call(path: string, body: unknown, key?: string) {
  const response = await fetch(`${LOCAL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key === undefined ? {} : { 'X-Demo-Key': key }) },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error(`Nothing answers at ${LOCAL}. Start the Worker first with npm run local.`)
  })
  return { status: response.status, body: (await response.json().catch(() => ({}))) as Record<string, any> }
}

async function main() {
  const files = process.argv.slice(2)
  if (files.length === 0) {
    console.error('Usage: npm run local:seed -- <pdf>...   (for example: npm run local:seed -- examples/pdfs/*.pdf)')
    process.exit(1)
  }

  // One local demo, the same one each run, given a fresh key.
  const demo = await call('/internal/demos', { fingerprint: 'local:seed', company: 'Local run', contact: 'You <you@localhost>' })
  if (typeof demo.body.key !== 'string') throw new Error(`The demo could not be created: ${JSON.stringify(demo.body)}`)
  const key = demo.body.key

  for (const path of files) {
    const name = basename(path)
    const uploaded = await call('/api/files', { name, ...(await pagesOf(path)) }, key)
    if (uploaded.status === 200) console.log(`${name}: ${uploaded.body.pages} pages, ${uploaded.body.chunks} chunks`)
    else if (uploaded.status === 409) console.log(`${name}: already there`)
    else throw new Error(`${name}: ${uploaded.body.error ?? uploaded.status}`)
  }

  console.log(`\nYour demo's key (the consent page asks for it once):\n${key}\n`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
