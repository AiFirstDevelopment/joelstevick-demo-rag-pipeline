// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Fetches the multi-modal corpus once: 40 pages of the Apollo Operations Handbook, Lunar
// Module, Volume I (September 1969), a NASA document in the public domain, from the Internet
// Archive. For each page it saves
//   evals/corpus/apollo-lm/pages/n<NNN>.jpg   the page image, grey, 1,200 pixels wide;
//   evals/corpus/apollo-lm/ocr.json           the archive's own OCR text of the page (Tesseract),
//                                             the text-only baseline the eval compares against;
//   evals/corpus/apollo-lm/pages.json         the page list: its number, kind and caption.
//
//   node evals/multimodal/fetch.mjs
//
// It needs ImageMagick (`magick`) for the resize. The files it writes are committed, so nobody
// needs to run it again; it is here so the corpus can be rebuilt and checked.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

// The archive item, and where its files are.
const ITEM = 'apollo-operations-handbook-lunar-module-vol-1-sep-69'
const BASE = `https://archive.org/download/${ITEM}`
const OUT = 'evals/corpus/apollo-lm'

// The pages, by the archive's page index n (the scan's n-th image, from 0; not the handbook's own
// page numbers). Picked by hand for a mix: labelled diagrams and schematics, tables, and plain
// text pages as controls. None shows an insignia, a logo or a credit line.
const PAGES = [
  // Diagrams: labelled pictures whose words the archive's OCR mostly garbles.
  { n: 39, kind: 'diagram', caption: 'Figure 2.2-1. Guidance, Navigation, and Control Subsystem - Equipment Location' },
  { n: 67, kind: 'diagram', caption: 'Figure 2.2-12. Alignment Optical Telescope' },
  { n: 103, kind: 'diagram', caption: 'Figure 2.2-17. Abort Sensor Assembly - Simplified Block Diagram' },
  { n: 138, kind: 'diagram', caption: 'Figure 2.2-21. Canted Thrust Selection Logic' },
  { n: 155, kind: 'diagram', caption: 'Figure 2.2-26. Rendezvous Radar - Antenna Orientation No. I' },
  { n: 171, kind: 'diagram', caption: 'Figure 2.2-33. Landing Radar - Antenna Beam Configuration' },
  { n: 180, kind: 'diagram', caption: 'Figure 2.2-36. TTCA Manipulations' },
  { n: 184, kind: 'diagram', caption: 'Figure 2.2-38. Descent Engine Control Assembly - Simplified Block Diagram' },
  { n: 200, kind: 'diagram', caption: 'Figure 2.2-40. Descent Engine Control Schematic (Sheet 1 of 2)' },
  { n: 201, kind: 'diagram', caption: 'Figure 2.2-40. Descent Engine Control Schematic (Sheet 2 of 2)' },
  { n: 340, kind: 'diagram', caption: 'Figure 2.3-2. Descent Propulsion Section - Interface Diagram' },
  { n: 354, kind: 'diagram', caption: 'Figure 2.3-8. Helium Isolation Solenoid Valve, Latched-Open Position' },
  { n: 361, kind: 'diagram', caption: 'Figure 2.3-14. Variable-Area Injector - Quarter Section' },
  { n: 376, kind: 'diagram', caption: 'Figure 2.3-18. Ascent Propulsion Section - Simplified Functional Flow Diagram' },
  { n: 405, kind: 'diagram', caption: 'Figure 2.4-5. Propellant Quantity Measuring Device' },
  { n: 412, kind: 'diagram', caption: 'Figure 2.4-10. Helium Pressure Regulator Assembly; Figure 2.4-11. Relief Valve Assembly' },
  { n: 428, kind: 'diagram', caption: 'Figure 2.5-1. Electrical Power Subsystem - Signal Interface Block Diagram' },
  { n: 439, kind: 'diagram', caption: 'Figure 2.5-3. Electrical Power Subsystem - Functional Flow Diagram' },
  { n: 506, kind: 'diagram', caption: 'Figure 2.6-15. High-Pressure Oxygen Regulator; Figure 2.6-16. Bypass Oxygen Pressure Relief Valve' },
  { n: 511, kind: 'diagram', caption: 'Figure 2.6-21. Cabin Relief and Dump Valve - Functional Schematic' },
  { n: 569, kind: 'diagram', caption: 'Figure 2.7-15. Audio Center No. 1 - Block Diagram' },
  { n: 591, kind: 'diagram', caption: 'Figure 2.8-3. Explosive Devices Subsystem - Overall Functional Diagram' },
  { n: 597, kind: 'diagram', caption: 'Figure 2.8-8. Descent Propellant Tank Prepressurization - Simplified Schematic Diagram' },
  // Tables: scanned grids, where OCR loses which value belongs to which row.
  { n: 78, kind: 'table', caption: 'Table 2.2-1. DSKY Verb List' },
  { n: 82, kind: 'table', caption: 'Table 2.2-2. DSKY Noun List' },
  { n: 91, kind: 'table', caption: 'Table 2.2-5. DSKY Alarm Codes (cont); Table 2.2-6. Planet and Star Codes' },
  { n: 307, kind: 'table', caption: 'Table 2.2-34. Primary Guidance and Navigation Section - Performance and Design Data (cont)' },
  { n: 311, kind: 'table', caption: 'Table 2.2-36. Rendezvous Radar and Transponder; Table 2.2-37. Landing Radar - Performance and Design Data' },
  { n: 319, kind: 'table', caption: 'Table 2.2-40. Guidance, Navigation, and Control Subsystem - Telemetry Measurements' },
  { n: 365, kind: 'table', caption: 'Table 2.3-2. Descent Propulsion Section - Performance and Design Data (cont)' },
  { n: 366, kind: 'table', caption: 'Table 2.3-2. Descent Propulsion Section - Performance and Design Data (cont); 2.3.7 Operational Limitations' },
  { n: 385, kind: 'table', caption: 'Table 2.3-5. Ascent Propulsion Section - Performance and Design Data' },
  { n: 386, kind: 'table', caption: 'Table 2.3-5. Ascent Propulsion Section - Performance and Design Data (cont)' },
  { n: 417, kind: 'table', caption: 'Table 2.4-2. Reaction Control Subsystem - Performance and Design Data (cont)' },
  { n: 461, kind: 'table', caption: 'Table 2.5-1. Circuit Breaker Characteristics' },
  { n: 609, kind: 'table', caption: 'Table 2.8-1. Explosive Devices Subsystem - Failure Modes (cont); Table 2.8-2. Performance and Design Data' },
  { n: 715, kind: 'table', caption: 'Table 2.10-1. Exterior Lights; Table 2.10-2. Interior Lights' },
  // Text pages: running prose, which OCR reads well. The controls.
  { n: 196, kind: 'text', caption: '2.2.3.7 Control Electronics Section modes; descent engine control' },
  { n: 348, kind: 'text', caption: '2.3.3.3 Engine Assembly (descent engine)' },
  { n: 370, kind: 'text', caption: 'Ascent propulsion: helium pressurization and propellant feed' },
]

/** A file from the archive, as bytes. */
async function download(path) {
  const response = await fetch(`${BASE}/${path}`)
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

mkdirSync(`${OUT}/pages`, { recursive: true })

// The archive's OCR comes as one text of the whole scan plus an index of where each page's text
// starts and ends in it: [start, end, ...] per page, in page order.
const text = gunzipSync(await download(`${ITEM}_hocr_searchtext.txt.gz`)).toString('utf8')
const index = JSON.parse(gunzipSync(await download(`${ITEM}_hocr_pageindex.json.gz`)).toString('utf8'))

const ocr = {}
for (const page of PAGES) {
  // The page image as the archive serves it (about 1,240 by 1,600, colour JPEG), resized to
  // 1,200 wide and turned grey: the scans are black on white, so colour only adds bytes.
  const name = `n${String(page.n).padStart(3, '0')}.jpg`
  writeFileSync(`${OUT}/pages/${name}.orig`, await download(`page/n${page.n}.jpg`))
  execFileSync('magick', [`${OUT}/pages/${name}.orig`, '-resize', '1200x', '-colorspace', 'Gray', '-quality', '80', `${OUT}/pages/${name}`])
  execFileSync('rm', [`${OUT}/pages/${name}.orig`])

  // The page's OCR text: its slice of the whole.
  const [start, end] = index[page.n]
  ocr[page.n] = text.slice(start, end).trim()
  console.log(name, page.kind)
}

// The page list, with each image's path, and the OCR, keyed by page index.
writeFileSync(`${OUT}/pages.json`, JSON.stringify(PAGES.map((page) => ({ ...page, image: `pages/n${String(page.n).padStart(3, '0')}.jpg` })), null, 2) + '\n')
writeFileSync(`${OUT}/ocr.json`, JSON.stringify(ocr, null, 2) + '\n')
