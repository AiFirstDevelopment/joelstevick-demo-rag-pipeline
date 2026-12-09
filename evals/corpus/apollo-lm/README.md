# The multi-modal corpus: 40 pages of the Apollo LM handbook

**Source.** *Apollo Operations Handbook, Lunar Module, LM 6 and Subsequent, Volume I: Subsystems Data*
(LMA790-3-LM, 15 September 1969), prepared under the direction of the National Aeronautics and Space
Administration, as scanned by the Internet Archive:
[archive.org/details/apollo-operations-handbook-lunar-module-vol-1-sep-69](https://archive.org/details/apollo-operations-handbook-lunar-module-vol-1-sep-69).

**Status.** A NASA document, in the public domain in the United States. The pages chosen show no insignia, logo or
credit line (the title page and the list of effective pages are left out for that reason).

**What is here.**

| file | what |
|---|---|
| `pages/n<NNN>.jpg` | 40 page images, `NNN` the archive's page index (its `page/n<N>.jpg`, counted from 0), resized to 1,200 pixels wide and grey |
| `pages.json` | each page's index, kind (`diagram`, `table` or `text`), caption and image path |
| `ocr.json` | the archive's own OCR text of each page (Tesseract 5), the text-only baseline |
| `readings.json` | what the vision model read on each page: its text, its tables and a description of each diagram, cached so re-runs and tests never call the model |

[evals/multimodal/fetch.mjs](../../multimodal/fetch.mjs) downloaded the pages and the OCR;
[evals/multimodal/ingest.ts](../../multimodal/ingest.ts) wrote `readings.json`.
