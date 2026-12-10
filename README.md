# The RAG pipeline behind joelstevick.com/demo

[joelstevick.com/demo](https://joelstevick.com/demo) lets a visitor upload their own PDFs and ask
up to ten questions. Each answer is two to four sentences, or a list of up to twelve items when it names
several things, citing the file and page it rests on. The answer appears a sentence at a time, each sentence checked
against its sources before it is shown, and a sentence whose citations don't check out is never shown. This repository is that demo's code,
from the page in the browser to the Worker that answers, plus the eval harness used to tune it.

It runs on Cloudflare: a Pages site (the page and its functions), a private Worker (the pipeline),
D1 (SQLite) for chunks and questions, Vectorize for the vectors, Workers AI for embeddings
(bge-m3), and Claude through the Anthropic API for reranking and answering.

```mermaid
flowchart LR
  B["Browser<br/>demo.html"] -->|"page text as JSON"| P["Pages Function<br/>/api/demo/*"]
  P -->|"DEMO service binding"| W["Demo Worker<br/>demo/src"]
  W --> D[("D1<br/>chunks, questions")]
  W --> V[("Vectorize")]
  W --> A["Workers AI<br/>bge-m3"]
  W --> C["Claude<br/>rerank, answer"]
  H["MCP host<br/>Claude Code"] -->|"/mcp/demo, OAuth"| P2["Pages Functions<br/>/mcp/demo, /oauth/*"]
  P2 -->|"DEMO service binding"| W
  W --> K[("KV<br/>OAuth grants")]
```

## Trace a request, from the browser inward

Read the files in this order; the line links land on the step.

### 1. The page: `demo.html`

- `GET /demo` is the static [demo.html](demo.html). Its script ([line 119](demo.html#L119)) does
  the browser's part.
- On load it asks `GET /api/demo/session` for the demo's files and questions left
  ([line 181](demo.html#L181)).
- **The PDFs never leave the browser.** Picking files fires the change handler
  ([line 271](demo.html#L271)); `pagesOf` ([line 257](demo.html#L257)) reads each PDF with pdf.js and
  extracts each page's text. Only that text and the file name are posted, one file at a time, to
  `POST /api/demo/files` ([line 280](demo.html#L280)).
- Removing a file sends `DELETE /api/demo/files` ([line 159](demo.html#L159)); asking sends
  `POST /api/demo/ask` with `Accept: text/event-stream` ([line 433](demo.html#L433)), so the answer
  comes back as a stream (step 6).

### 2. The Pages Functions: `functions/`

Cloudflare Pages routes by file name: `functions/demo.ts` serves `/demo`, and
`functions/api/demo/[[path]].ts` is a catch-all for every path under `/api/demo/`.

- [functions/demo.ts](functions/demo.ts#L10): `GET /demo?key=…` (a bookmarked link) sets the demo
  cookie, then serves the page. Without a key it serves the page unchanged.
- [functions/api/demo/[[path]].ts](functions/api/demo/[[path]].ts#L26): the proxy. It allows only
  `session`, `files`, `ask` and `grants`, reads the visitor's demo key from the cookie
  ([functions/_lib/demo.ts](functions/_lib/demo.ts#L13)), and forwards the request to the Worker as
  `X-Demo-Key` through the `DEMO` service binding ([line 48](functions/api/demo/[[path]].ts#L48)), with the
  page's `Accept` header. The Worker's response, a stream included, is handed back unread and
  unbuffered. The Worker has no public URL; this binding is the only way in.
- [functions/_lib/track.ts](functions/_lib/track.ts) is a stand-in here: on the site it is the
  visitor analytics and consent check, which are not part of this repository.

### 3. The Worker's entry: `demo/src/index.ts` and `app.ts`

- [demo/wrangler.toml](demo/wrangler.toml) names the entry (`main = "src/index.ts"`) and the
  bindings the runtime injects into `env`: `DB` (D1), `VECTORS` (Vectorize), `AI` (Workers AI).
  `ANTHROPIC_API_KEY` is a Worker secret.
- [demo/src/index.ts](demo/src/index.ts#L11) builds the Worker with `createApp`, passing a function
  that turns `env` into the models. The tests pass scripted models through the same door
  ([tests/support/scripted.ts](tests/support/scripted.ts)), so no test calls a paid API.
- [`createApp`](demo/src/app.ts#L1103) returns `{ fetch, scheduled }`. `fetch` calls
  [`route`](demo/src/app.ts#L1066), which looks the demo up by the key's SHA-256
  ([`signedIn`](demo/src/app.ts#L114)) and dispatches to `session`, `upload`, `remove`, `ask` or `grantsRoute`
  (the MCP and OAuth paths go to `oauthRoute` before any demo is looked up).
  `scheduled` runs daily: the health job (below), then [`purge`](demo/src/app.ts#L871), which deletes a demo's
  documents after 10 days without use, then the 25-month expiry and the MCP server's old rate counters.

### 4. Ingest: `upload` in `app.ts`

Search the file for `INGEST` to see each stage.

| Stage | Where | What |
|---|---|---|
| 1 | [app.ts:265](demo/src/app.ts#L265) | validate the name, page count and each page's text |
| 2 | [app.ts:292](demo/src/app.ts#L292) | claim the file name (one row per file) |
| 3 | [app.ts:306](demo/src/app.ts#L306) | check the demo's limits in one atomic statement |
| 4 | [app.ts:328](demo/src/app.ts#L328) | chunk each page: [chunks.ts](demo/src/chunks.ts#L19), about 900 characters, cut at a sentence end |
| 5 | [app.ts:338](demo/src/app.ts#L338) | store the chunks in D1, rolled back on failure |
| 6 | [app.ts:370](demo/src/app.ts#L370) | embed the chunks (bge-m3) and upsert the vectors into Vectorize, under the demo's id as namespace |
| 7 | [app.ts:385](demo/src/app.ts#L385) | notify on a demo's first upload, and reply |

If embedding fails, the file is still searchable by keywords; nothing the visitor sees depends on it.

### 5. Ask: `ask` in `app.ts`

Search the file for `ASK` to see each stage.

| Stage | Where | What |
|---|---|---|
| 1 | [app.ts:548](demo/src/app.ts#L548) | validate the question |
| 2 | [app.ts:552](demo/src/app.ts#L552) | reserve one of the ten questions, atomically |
| 3-4 | [app.ts:682](demo/src/app.ts#L682) | [`retrieval`](demo/src/app.ts#L481): read every chunk from D1, embed the question and query Vectorize, then [`fuseKeywordAndVector`](demo/src/retrieval.ts#L131) runs BM25 and merges both rankings by reciprocal rank fusion |
| 5 | [app.ts:705](demo/src/app.ts#L705) | [`rerank`](demo/src/models.ts#L258): Claude Haiku orders the 48-chunk pool; then [`widen`](demo/src/widen.ts#L38) adds each chosen chunk's neighbours under a character budget |
| 6-7 | [app.ts:715](demo/src/app.ts#L715) | [`answer`](demo/src/models.ts#L338): Claude Sonnet streams its answer from those passages only, each sentence ending with the ids it cites; [`units`](demo/src/check.ts#L295) cuts the text so far into complete sentences and list items, and [`checkUnits`](demo/src/check.ts#L384) checks each one as it completes: every cited id was given and every figure appears in a cited passage. A unit that passes is released; the first that fails ends the answer there, and if nothing passed the fallback is shown |
| 8 | [app.ts:837](demo/src/app.ts#L837) | return the answer with each source's stored text, never the model's paraphrase |

`widen` joins a chosen chunk only with neighbours on its own page or the page next to it
([`adjacent`](demo/src/widen.ts#L30)). In an uploaded PDF the chunks on either side of a page with no text (a
full-page figure or a scan with no text layer) are next to each other in the file's order but two pages apart, so
they no longer join: the text before that page and the text after it are not one passage, and the page between them,
which the passage would seem to span, contributed nothing to it.

Retrieval is split on purpose: everything that reaches a service and can fail (D1, the embedding
model, Vectorize) is in `retrieval`, with its fallbacks, so `fuseKeywordAndVector` stays a pure function of
plain values that can be tested with arrays alone.

The stages are one async generator, [`answering`](demo/src/app.ts#L663), which yields an event at
each step ([`AskEvent`](demo/src/app.ts#L527)). [`ask`](demo/src/app.ts#L544) renders those events
two ways: as server-sent events when the request asks for `text/event-stream`, or drained to one
JSON body for every other caller, such as the eval harness ([line 568](demo/src/app.ts#L568)).

### 6. The streamed answer: back in `demo.html`

- The answer arrives as server-sent events: `stage` (the step the ask is at), `unit` (one checked
  sentence or list item), `stopped` (a later sentence failed its check), then exactly one of
  `done`, `fallback` or `error`.
- The ask is a `POST`, so the browser's `EventSource` cannot read it; [`events`](demo.html#L399)
  reads the body with a reader and yields each whole event.
- The submit handler acts on each event as it arrives ([line 461](demo.html#L461)): the status
  line names the stage, each unit is appended to the answer, a stop draws a line under what was
  shown, and `done` draws the sources.
- What was shown stays: every sentence on the page passed its own check before it was sent.

## The MCP server: the same documents, from Claude Code

The demo is also an MCP server at `https://joelstevick.com/mcp/demo`, so a visitor's uploaded PDFs can be searched, asked
and read from Claude Code or any MCP host: `claude mcp add --transport http my-docs https://joelstevick.com/mcp/demo`.
The demo page shows that line once a PDF is uploaded, with the apps the visitor has allowed and a Disconnect for each.
[docs/mcp-oauth-flow.md](docs/mcp-oauth-flow.md) walks the whole flow over the wire, step by step, with the code for each.

- **The protocol is a library's, not ours.** The server is built on the official TypeScript SDK
  (`@modelcontextprotocol/server`), which handles both the 2026-07-28 revision and the 2025 ones, discovery, envelopes and
  errors. Our code registers three tools, the files and their pages as resources, and one prompt:
  `build` ([mcp.ts:241](demo/src/mcp.ts#L241)), served a fresh server per request by `serveMcp`
  ([mcp.ts:490](demo/src/mcp.ts#L490)).
- **The tools.** `search_documents` (passages, no answer, costs nothing), `ask_documents` (the page's own `ask`, so the
  same checked answer, one of the ten questions; it sends progress notifications and still records an answer whose
  caller left: `answerFrom`, [mcp.ts:185](demo/src/mcp.ts#L185)), and `remove_file`, the one write.
- **Authorization is OAuth 2.1, and a library's too** (Cloudflare's `@cloudflare/workers-oauth-provider`, its store a KV
  namespace bound as `OAUTH_KV`): discovery documents, client registration, PKCE, tokens, refresh and revocation. Our
  part ([oauth.ts:63](demo/src/oauth.ts#L63)): the settings; the consent page `authorize`
  ([oauth.ts:253](demo/src/oauth.ts#L253)), where the visitor is the demo their cookie names and ticks
  what the app may do (`docs:read` always, `docs:write` to remove a file); and the grant, which holds the demo's id so a
  token can only ever reach that demo's documents.
- **Token exchange (RFC 8693): the visitor's token is never passed on.** The resource list comes from the document
  store, `GET /api/docs-store/files`, a separate API with its own audience. The MCP server does not forward the
  token it was given, whose audience is `/mcp/demo`; it trades it at `POST /oauth/token` with grant type
  `urn:ietf:params:oauth:grant-type:token-exchange`, authenticating as its own confidential client, `mcp-demo-server`
  (its secret a Worker secret, `DOCS_STORE_CLIENT_SECRET`), and gets a token issued for `/api/docs-store` with the
  store's one scope, `documents:read`, for the same user and for at most five minutes
  ([demo/src/token-exchange.ts](demo/src/token-exchange.ts): `tokenExchange` at
  [token-exchange.ts:108](demo/src/token-exchange.ts#L108), the store's `docsStoreRoute` at
  [token-exchange.ts:180](demo/src/token-exchange.ts#L180), and `filesFromStore` at
  [token-exchange.ts:211](demo/src/token-exchange.ts#L211), which does both). The exchange is caught in
  `oauthRoute` before the library ([oauth.ts:167](demo/src/oauth.ts#L167)), because the library's own exchange
  only re-issues a token for the same resource and scopes. The store accepts only a token the exchange issued for its
  audience, so an MCP token forwarded unchanged is refused with 401 `invalid_token`.
- **The Pages side only forwards.** `/mcp/demo` ([functions/mcp/demo.ts](functions/mcp/demo.ts)), `/oauth/*`
  ([functions/oauth/[[path]].ts](functions/oauth/%5B%5Bpath%5D%5D.ts)) and the two `/.well-known/` discovery documents
  ([functions/_middleware.ts](functions/_middleware.ts)), and the document store `/api/docs-store/*`
  ([functions/api/docs-store/[[path]].ts](functions/api/docs-store/%5B%5Bpath%5D%5D.ts)) go to the Worker through
  `forwardToDemo` ([demo-mcp.ts:29](functions/_lib/demo-mcp.ts#L29)), which drops any `X-Demo-*` header a caller
  sends: only the site says which demo a browser's cookie names.
- **Tests:** [demo/tests/mcp.test.ts](demo/tests/mcp.test.ts) connects with the SDK's own client in both protocol eras,
  runs the whole OAuth flow, and has a test per guard: another demo's documents, a scope the user didn't tick, a
  disconnected app, document text where instructions go, an unbounded result, and no protocol or OAuth code of our own.
  [demo/tests/token-exchange.test.ts](demo/tests/token-exchange.test.ts) exchanges a real MCP token from the whole
  flow and calls the store with the result: a wrong secret, a wrong target or scope, a forwarded MCP token and an
  expired token are each refused, and the store returns only the files of the token's own demo.

## Agentic search: your own MCP host, in about 100 lines

[examples/search-loop/](examples/search-loop/) calls the MCP server from your own code instead of Claude Code.
[loop.ts](examples/search-loop/loop.ts) lists the server's tools and offers Claude only the ones marked
`readOnlyHint` (`search_documents`), then loops: Claude asks for a search, the loop runs it on the server
(`callTool`) and hands the passages back as a `tool_result`, until Claude answers with the file and page of each
fact or `MAX_TURNS` model calls have been made. A call to a tool it was not offered is refused in code.
[main.ts](examples/search-loop/main.ts) signs in with the SDK's OAuth client: your browser opens the consent page,
comes back to `127.0.0.1` with a code, and the SDK trades it for a read-only token.

```sh
ANTHROPIC_API_KEY=... npm run search -- "What does the warranty cover?"
```

[demo/tests/search-loop.test.ts](demo/tests/search-loop.test.ts) runs the loop against the real server in the
Worker, signed in through the whole OAuth flow, with a scripted model.

## Watching the pipeline: daily metrics, drift, a canary

Every question is recorded (`questions`, with `via`: the page, MCP or the canary), and the Worker's daily job
([demo/src/health.ts](demo/src/health.ts)) watches them:

- **Daily metrics** (`rollUp`, [health.ts:81](demo/src/health.ts#L81)): per day and route, the
  questions, how many were answered, the fallbacks by reason (not found, refused by the check, model failure, stopped),
  and the p50 and p95 time to answer, into `pipeline_days`.
- **Drift** (`driftFlags`, [health.ts:128](demo/src/health.ts#L128)): each day against the 14 days
  before it. A rate is flagged above its baseline by more than 3 standard errors of a binomial and at least 5 points;
  the p95 time at over 1.5 times the baseline days' median; a day needs 10 questions and the baseline 30.
- **A canary** (`runCanary`, [health.ts:220](demo/src/health.ts#L220)): six fixed questions about a
  fixed, invented 16-page document ([demo/src/canary.ts](demo/src/canary.ts)), asked through the real pipeline every
  day. The document is longer than the 12 passages an answer is written from, so the ask takes its retrieval and reranking
  path rather than reading the document whole; a canary that cannot run is itself a flag. `CANARY_ENABLED=0` turns it off.
- `/internal/admin/health` serves the days, flags and canary runs. On joelstevick.com an admin page shows them and a
  flagged day sends an alert; those are the site's, not part of this repository.
- **Tests:** [demo/tests/health.test.ts](demo/tests/health.test.ts).

## The eval harness: `evals/`

[evals/README.md](evals/README.md) covers running and reading it; [evals/JOURNAL.md](evals/JOURNAL.md)
is how the runs were used to tune the pipeline.

- [evals/run.mjs](evals/run.mjs) starts the Worker locally under `wrangler dev`, uploads the corpus
  through `POST /api/files` exactly as the page extracts it, asks each case in
  [evals/cases.jsonl](evals/cases.jsonl) through `POST /api/ask`, and scores it: required facts in
  the answer, and whether each expected source reached the pool, the context and the citations. A
  miss names the stage that lost it.
- [evals/worker.ts](evals/worker.ts) is the same `createApp` with the real models, plus `/eval/*`
  routes for the runner. It traces every Anthropic call by wrapping `fetch`; a streamed answer's
  tokens are read from its events by [evals/trace.ts](evals/trace.ts) as the stream passes through.
  Each run records the time to the first sentence beside the total.
- Spend is capped in `run.mjs`. Each run's results are in [evals/runs/](evals/runs/).
- The corpus in [evals/corpus/](evals/corpus/) is not MIT licensed (see [LICENSE](LICENSE)). The
  résumé has some personal details redacted, in the PDF and in the run results that quote it.

## Multi-modal search: answering from diagrams and scanned tables

Everything above reads a PDF's text layer. Much of what an engineer needs is not in text: it is a label on a
schematic, an arrow between two boxes, a cell in a scanned table. OCR (reading the letters off the page image) gets
the words but loses where they sit, so "which relay starts the engine" or "what is the second row's value" can't be
answered from it. **Multi-modal search** gives the pipeline the pictures too: a vision model reads each page image
into text at ingest, and the answer model is shown the page image itself when a passage comes from a diagram or a
table. The code is [demo/src/multimodal.ts](demo/src/multimodal.ts); the corpus is 40 pages of NASA's *Apollo
Operations Handbook, Lunar Module, Volume I* (1969, public domain, [evals/corpus/apollo-lm/](evals/corpus/apollo-lm/)):
23 diagram pages, 14 table pages and 3 text pages.

```mermaid
flowchart LR
  I["Page image<br/>n200.jpg"] -->|"readPage<br/>Claude Opus, once"| R["Reading<br/>text, tables, diagrams in words"]
  R -->|"cached"| J[("readings.json")]
  J -->|"readingText, chunkPage"| C["Chunks<br/>each keeps its page image"]
  C -->|"bge-m3"| V["Vectors"]
  Q["Question"] --> F["BM25 + vectors<br/>fused by rank"]
  V --> F
  F --> K["Rerank (Haiku), widen"]
  K -->|"passages + the page images<br/>of diagram and table passages"| A["Answer (Sonnet)"]
  A --> X["Every sentence checked<br/>check.ts"]
```

**Ingest** ([evals/multimodal/ingest.ts](evals/multimodal/ingest.ts), `npm run ingest:pages`):

- `readPage` sends one page image to Claude Opus 5.5 (base64, labelled with its page) with structured output, and
  gets back the page's running text, each table written out one row per line (`row | column: value`), and each
  diagram described in sentences: every component with its label as printed, what connects to what, every figure.
  The call goes through the official Anthropic SDK, wrapped as the pipeline's `Claude` so the tests can script it.
- The reading is cached in [readings.json](evals/corpus/apollo-lm/readings.json), which is committed: the eval and
  the tests never call the vision model. A page already in the cache is skipped. Reading all 40 pages cost $1.61.
- `readingText` turns a reading into one text, and from there it is an ordinary page: `chunkPage` cuts it, bge-m3
  embeds it, BM25 and vector search find it. `pageChunks` numbers the chunks in page order, gives each one the id
  `p<page>-<n>` and, when the page held a diagram or a table, its page image: the image's path and the page it
  shows (`Chunk.image`, a `PageImage`).

**Answer** (`askPages`, the Worker's stages over pages in memory):

- Retrieval, the Haiku rerank and widen are the pipeline's own. `widen` joins a chosen chunk only with neighbours on
  its own page or the page next to it, so two pages far apart in the handbook (184 and 200) never become one passage.
  A widened passage keeps the image of every chosen chunk in it (`images`), each with the page it shows, so two chosen
  chunks on pages side by side (the last of page 200 and the first of 201) join into one passage and keep both
  pictures; a neighbour added only for context brings its words, not its picture.
- `picturesFor` takes the page images of the passages the answer will be written from, once each, best passage first,
  at most three (`MAX_PICTURES`), each labelled with the page its image shows. An image costs
  `ceil(width / 28) × ceil(height / 28)` input tokens: the corpus's page scans are 1,200 pixels wide and 1,524 to
  1,554 tall, so each is 43 × 55 = 2,365 to 43 × 56 = 2,408 tokens.
- `answer` (models.ts) sends them before the passages, each after a line naming its page (`userContent`: a text
  block, then an image block), and adds `PICTURE_RULES` to the answer rules: read the picture, cite the passage
  from the same page. With no pictures the request is exactly what it was.
- The checks are unchanged. Each sentence must cite passages it was given, and every figure in it must be in a
  passage it cites. The check reads text, not pictures, so a figure the model reads off an image but the reading
  missed is refused rather than shown unchecked.

**Three modes.** The eval asks every question three ways, all through the same `askPages`:

- **text-only**: each page's OCR text from the Internet Archive (`ocr.json`), no pictures: the baseline;
- **reading**: the vision model's reading of each page, no pictures;
- **multi-modal**: the vision model's reading, and the page images of diagram and table passages.

Two things vary, the pages' text and the pictures, and each step between modes changes one of them: text-only to
reading changes the text, reading to multi-modal adds the pictures.

**Scoring** ([evals/multimodal/score.ts](evals/multimodal/score.ts)). A fact is stated when one of its match terms is
in the shown answer as a whole term with its unit (`128 kpps`, `19°` and `45'`), so `12` does not match `120` and `5`
does not match `0.5`; case and hyphens do not matter (`115-volt` matches `115 volt`). A case passes when every fact is stated and a passage the answer cites holds the question's
page; an answer with the right figure cited to another page counts under "facts stated" but does not pass.

**The golden set** ([evals/multimodal/cases.jsonl](evals/multimodal/cases.jsonl)): 20 questions whose answer is in a
diagram or a scanned table (a relay's label, a valve between two parts, a note on a flow diagram, a table cell), each
written from the page image with its page and the label as printed, and 4 control questions on running text.

```sh
npm run ingest:pages                                  # only for pages not yet in readings.json; needs ANTHROPIC_API_KEY
npm run eval:multimodal -- --label <name>             # all three modes; needs ANTHROPIC_API_KEY and wrangler login (bge-m3 remote)
npm test                                              # demo/tests/multimodal.test.ts: scripted models, cached readings
```

The eval's spend is capped at $4 a run and $10 across its runs ([evals/runs/multimodal-ledger.json](evals/runs/multimodal-ledger.json)).

Results of the committed run ([evals/runs/2026-12-09T21-13-05-three-modes/results.md](evals/runs/2026-12-09T21-13-05-three-modes/results.md), $1.73, 24 cases each asked three ways):

<!-- numbers from evals/runs/2026-12-09T21-13-05-three-modes/results.json -->
| mode | diagram (12) | table (8) | text controls (4) | all (24) | facts stated | source page cited | spend |
|---|---|---|---|---|---|---|---|
| text-only (OCR) | 5/12 | 8/8 | 4/4 | 17/24 | 18/24 | 18/24 | $0.46 |
| reading, no pictures | 12/12 | 8/8 | 4/4 | 24/24 | 24/24 | 24/24 | $0.46 |
| multi-modal | 12/12 | 8/8 | 4/4 | 24/24 | 24/24 | 24/24 | $0.81 |

What it shows: on diagrams the OCR baseline passes 5 of 12 (it misses a relay's label, a valve between two parts, a
beam angle written with Greek letters and minute marks); one more of its answers states the right figure but cites
another page (mm-12's filter rating from the table on page 385), so it does not pass. The vision model's reading alone
passes all 24, and sending the page images as well passes the same 24: in this run the whole gain comes from the
reading at ingest, and the pictures add nothing the eval measures while nearly doubling the answer's cost ($0.81
against $0.46). The multi-modal mode did send each picture question's own page image (20 of 20); for mm-06 it sent
the images of both page 200 and page 201, where the run before this fix sent page 200's alone. The scanned tables in this
handbook are clean print, so the archive's OCR reads them well and every mode passes every table question; a poorer
scan would separate them. Between this run and the one before it, OCR's mm-08 went from fail to pass (the same four
pilot valves, cited this time to page 201 as well as page 348). One run of 24 cases is noisy: repeat it before trusting
a small difference.

## Agentic search over the handbook: the model decides what to search for

The pipeline's ordinary ask is **single-shot**: the question is searched once (BM25 and bge-m3, fused by rank), Haiku
reranks the pool, and Sonnet answers from the twelve best passages. When an answer needs facts from two pages, that one
search, worded as the question is worded, has to bring back both. **Agentic search** hands the searching to the model:
it is given tools, calls them as often as it decides to, rewrites its queries, follows a passage to the page it
refers to, and stops when it has what it needs. The code is [demo/src/agentic.ts](demo/src/agentic.ts); the corpus is
the same 40 pages of the Apollo LM handbook as above, read by the vision model, with no pictures.

**The tools** ([TOOLS](demo/src/agentic.ts#L71), each with a description the model reads to decide when to call it,
and a JSON Schema held with `strict: true`):

- `search(query)` ([`searchTool`](demo/src/agentic.ts#L248)): the single-shot ask's own retrieval on the model's query
  instead of the question: the query's nearest chunks by bge-m3 fused with BM25's into a pool of 48, the Haiku rerank,
  and the best 5 passages returned, each under its id and page (`[p365-2] (page 365)`), not widened. The single-shot
  ask is given more per search: the reranker's best 12, each widened by its neighbouring chunks; the agent gets 5
  unwidened passages a search and searches again or reads the page when it needs more.
- `read_page(page)` ([`readPageTool`](demo/src/agentic.ts#L259)): every passage of one page, in order. For a page the
  corpus does not hold it returns an error that lists the pages it does.

**The loop** ([`agenticSearch`](demo/src/agentic.ts#L152)) calls the Messages API through the official Anthropic SDK
(`client.messages.create`), with the model, the agent's rules ([AGENT_RULES](demo/src/agentic.ts#L100): how to search
and when to stop, then the pipeline's own answer rules, [ANSWER_RULES](demo/src/models.ts), word for word the rules the
single-shot answer is written under), both tools and the whole conversation so far. Each reply
either holds `tool_use` blocks or it does not:

- With tool calls, the loop runs each one ([`runTool`](demo/src/agentic.ts#L230)), which checks the input against the
  tool's schema first. The reply goes back into the conversation whole, and every call gets a `tool_result` with the
  same `tool_use_id`. A failed call (a page that is not there, an unknown tool, the embedding model down) becomes a
  result with `is_error: true` and the reason, so the model reads it and tries something else; the loop does not end.
- Without tool calls, the reply is the answer, and the loop ends: the model has stopped itself. A reply that stopped
  for another reason (cut off at `max_tokens`, or a refusal) also ends the loop, and its tool calls are not run, since
  one cut off mid-input would carry a partial input. The run records its `stop_reason` and labels it `cut-off` or
  `refusal` ([`stoppedBy`](demo/src/agentic.ts#L217)), not as an answer.

**The caps**, in code, so the loop ends whatever the model does: at most 8 model calls (`MAX_STEPS`) and 12 tool calls
(`MAX_TOOL_CALLS`) a question. A tool call past the budget is not run; it is answered with an error saying the
budget is spent. When either cap is reached, the next call is sent with `tool_choice: {type: "none"}`
([line 171](demo/src/agentic.ts#L171)), which lets the model answer but not call a tool, so a model that keeps searching
still answers from what it found.

**The answer is checked as every answer is** ([`checkReply`](demo/src/check.ts#L441), one function that `askPages`
calls too): each sentence must cite passages a tool returned in this loop (a sentence without ids is
held and checked with the next one that has them), and every figure in it must be in a passage it cites. The first
sentence that fails ends the answer there.

**The model** is Claude Sonnet 5.5, the pipeline's answer model, so the eval compares two ways of searching and not two
models; it costs half what Opus 5.5 does, and a loop sends the whole conversation again on every call.

**The golden sets.** The original set ([evals/agentic/cases.jsonl](evals/agentic/cases.jsonl)): 16 questions whose answer is on two or
three pages, written by reading the pages: compare a value across two tables (the descent and ascent engines'
nozzle diameters), follow a reference (the DECA's power supply takes d-c power from the ATCA; the EPS diagram gives
the inverters' sync pulses), or combine a restriction in text with a figure in a table; and 3 single-page controls.
The agent's rules were tuned on this set, by reading its failures, so it is not a fair test of them. The held-out set
([evals/agentic/heldout.jsonl](evals/agentic/heldout.jsonl)): 15 questions written blind, from the corpus alone, by a
writer that had seen no run and no failure, and not edited after any result: 8 multi-hop questions where the second
lookup depends on what the first finds (the question names a switch or a line; only one page says which relay or
part it is, and another page gives that part's value), 3 compare, 2 combine and 2 controls. Every figure's match term
carries its unit. Each fact names its page and every other page that states it (`or_pages`), and a test checks that
one of its match terms is in each of those pages' readings. **Scoring** ([evals/agentic/score.ts](evals/agentic/score.ts))
states a fact as the multi-modal eval does (one of its match terms as a whole term, so `12` does not match `120`; the
original set also has bare figures and names, `10,730` and `k14`), and passes a case only when every fact is stated
and, for every fact, a shown sentence that states it cites its page: two facts with the same figure on two pages
(ag-07's 333 psia) each need a sentence citing their own page. It reads the answer as shown: a case whose last
sentence was refused still passes when what was shown before it holds every fact.

```sh
npm run eval:agentic -- --label <name> [--set heldout|heldout2|dependent]   # both modes; needs ANTHROPIC_API_KEY and wrangler login (bge-m3 remote)
npm test                                 # demo/tests/agentic.test.ts: a scripted model returning tool_use blocks
```

The eval's spend is capped at $3 a run and $10 across its runs ([evals/runs/agentic-ledger.json](evals/runs/agentic-ledger.json));
a case starts only when its most possible cost ($0.80) still fits. Each agentic question's trace, every query and every
page read, is in the run.

Both modes answer under the same rules: the two lines first written for the agent alone (at most four sentences; each
figure as a passage prints it) are in ANSWER_RULES, and the prompts were frozen before these runs. Results, the
held-out set run three times and the original set once:

<!-- numbers from evals/runs/2026-12-09T22-11-03-heldout-1, 2026-12-09T22-14-43-heldout-2, 2026-12-09T22-18-10-heldout-3 and 2026-12-09T22-21-59-original-shared-rules, results.json -->
| set | mode | passes, mean | range | multi-hop (8), mean | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|
| held-out (15), 3 runs | single-shot | 14.7/15 | 14-15 | 7.7/8 | 1.0 | 0 | 4.1 s | $0.020 |
| held-out (15), 3 runs | agentic | 12.7/15 | 12-13 | 6.7/8 | 2.4 | 2.3 | 9.4 s | $0.026 |
| original (19), 1 run | single-shot | 18/19 | | | 1.0 | 0 | 3.5 s | $0.019 |
| original (19), 1 run | agentic | 17/19 | | | 2.1 | 2.1 | 7.8 s | $0.021 |

Steps, tool calls, latency and cost are means per question. The four runs cost $2.79.

What it shows: on questions it was not tuned on, agentic search does not beat the single-shot ask; it does slightly
worse, two cases a run, at about 2.3 times the latency and 30% more cost. The gap is small and the runs vary by a case
or two, so the honest reading is no gain, not a proven loss. On the original 19, with the rules now shared, the two
modes are a case apart (18 and 17), within the noise; the earlier 19 against 17 for the agent came from rules only it
had. Single-shot's one retrieval already brings back both pages for these questions, multi-hop ones included: it is
given the reranker's best 12 passages, each widened by its neighbours, against the agent's 5 unwidened a search, on a
40-page corpus where the second page is rarely far from the first. The agent's misses were not searches that failed:
its traces found the pages, and it then wrote sentences the check refused, most often an uncited opening sentence,
either a summary or a note on where it found a figure ("The RCS figure is on page 417 ... so I'm citing that."),
checked with the next cited one and refused (`ungrounded`), or a fifth sentence (`overlong`). A corpus too large for one search to cover, or questions whose second
hop shares no words with the first, would test the agent where it should help; this set does not.

**The answer-rules fix, on a second held-out set.** Since every miss was in the writing, the shared ANSWER_RULES
([demo/src/models.ts](demo/src/models.ts)) gained three rules, for both modes alike: each sentence states one fact;
every sentence ends with its passage ids, copied exactly (`[p365-3]`, never `[365-3]`); no sentence without ids, and
none about the search, pages or labels. The four-sentence limit is unchanged, and so is the check (check.ts). The
rules were written from the first held-out set's misses, so that set no longer tests them. A second held-out set
([evals/agentic/heldout2.jsonl](evals/agentic/heldout2.jsonl), `--set heldout2`): 15 questions (8 multi-hop, 3 compare,
2 combine, 2 controls), written blind from the page readings by a fresh writer briefed with the corpus and the set's
format only (no run, no result, no miss, not the rules change), committed before the rules change and not edited after
any result; [demo/tests/heldout2.test.ts](demo/tests/heldout2.test.ts) checks it as the first set is checked.

<!-- numbers from evals/runs/2026-12-10T07-20-54-heldout2-1, 2026-12-10T07-23-28-heldout2-2, 2026-12-10T07-25-51-heldout2-3, 2026-12-10T07-32-23-heldout2-old-rules and 2026-12-10T07-28-27-heldout-new-rules, results.json -->
| set | rules | mode | passes, mean | range | multi-hop (8), mean | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| second (15), 3 runs | new | single-shot | 14.0/15 | 14-14 | 8.0/8 | 1.0 | 0 | 3.0 s | $0.019 |
| second (15), 3 runs | new | agentic | 13.0/15 | 12-14 | 7.3/8 | 2.1 | 2.1 | 6.5 s | $0.021 |
| second (15), 1 run | old | single-shot | 13/15 | | 8/8 | 1.0 | 0 | 3.1 s | $0.019 |
| second (15), 1 run | old | agentic | 13/15 | | 7/8 | 2.2 | 2.2 | 7.6 s | $0.023 |
| first (15), 1 run, not held out | new | single-shot | 15/15 | | 8/8 | 1.0 | 0 | 4.0 s | $0.020 |
| first (15), 1 run, not held out | new | agentic | 13/15 | | 6/8 | 2.5 | 2.5 | 8.0 s | $0.028 |

The five runs cost $3.18. What it shows: no measurable gain from the fix. Every change is a question or less, one
run against a mean of three, the size of the run-to-run noise. On the second set the agent still scores a little
below single-shot, a question a run, within the noise. One case, h2-12, fails in both modes in every run: page 311's
reading prints the radar's altitude capability as "40, 000 feet", which the figure check reads as 40 and 000, so the
answer's 40,000 is refused (`ungrounded`); 14 is the most either mode can pass on this set. In all six of the agent's
misses with the new rules its searches had returned every page needed: three were h2-12, and the others were a
summary opening the answer, a sentence about which table to cite, and a fifth sentence. The agent still opened 15 of
its 45 answers with a sentence with no ids (4 of 15 with the old rules on the same questions; single-shot 2 of 45): the
rules ask, and the check is what keeps such a sentence off the page.

**Where the agent wins: dependent hops.** On the held-out sets one search on the question already reached every page
the answer needed, so the agent had nothing to add. A third set asks the other kind of question
([evals/agentic/dependent.jsonl](evals/agentic/dependent.jsonl), `--set dependent`): the second page is named only
indirectly, so the term that finds it (a component's name, a switch, a light) is on the first page and not in the
question. Two writers, given only the corpus and the case format, wrote 40 two-page drafts; single-shot's own retrieval
was run on each question before any eval ([evals/agentic/reach.ts](evals/agentic/reach.ts),
[evals/agentic/drafts/](evals/agentic/drafts/README.md)), and only the 9 where the second page was not among the
passages single-shot is given were kept (31 dropped), with 2 single-page controls. The set was committed before it
was run and is never edited; [demo/tests/dependent.test.ts](demo/tests/dependent.test.ts) checks it.

<!-- numbers from evals/runs/2026-12-10T09-35-30-dependent-1, 2026-12-10T09-38-06-dependent-2 and 2026-12-10T09-40-32-dependent-3, results.md -->

| run | single-shot, two-page | agentic, two-page | single-shot, controls | agentic, controls | cost |
|---|---|---|---|---|---|
| 1 | 0/9 | 9/9 | 2/2 | 2/2 | $0.66 |
| 2 | 0/9 | 7/9 | 2/2 | 2/2 | $0.65 |
| 3 | 0/9 | 7/9 | 2/2 | 2/2 | $0.50 |

The agent's misses: dk-06 in runs 2 and 3, dk-22 in run 2, dk-02 in run 3. The set is chosen so that one search fails,
so it measures what the loop adds when it is needed, not how often it is needed: on these 40 pages, one search reached
the second page for 31 of the 40 drafts.

### Ask your own question

`npm run ask` puts your own question to the same 40 pages, through the same code the two evals measure
([evals/ask/ask.ts](evals/ask/ask.ts); the setup it shares with them is [evals/apollo.ts](evals/apollo.ts)):

```sh
npm run ask -- "What is the descent engine's maximum thrust?"            # multi-modal, the default
npm run ask -- "What is the descent engine's maximum thrust?" --mode agentic   # or text, reading
npm run ask -- "What is the descent engine's maximum thrust?" --all     # every mode, one after another
```

It needs `ANTHROPIC_API_KEY` in the environment and `wrangler login` (bge-m3 embeds through Workers AI). It prints the
answer, whether the check refused a sentence and why, each cited passage's page and first line, the page images sent
(multi-modal) or each search and page read (agentic), then the time and cost. Asks share a $2 cap in
`evals/runs/ask-ledger.json` (gitignored); past it, the command refuses. A real run:

```text
== agentic (the model searches as many times as it decides) ==

The descent engine's nominal full-throttle thrust is 9,870 pounds (94%). Its minimum thrust is 1,050 pounds (10%). The engine must not be operated between 65% and 92.5% throttle, because the cavitating venturis become unpredictable in that range.

Check: every sentence passed.

Cited (2):
  p. 366       Descent Propulsion Section - Performance and Design Data (cont)
  p. 366       If temperature limits are exceeded, the resultant rough combustion may adversel…
Also returned by its tools, not cited (6): pages 138, 184, 348, 366, 386

Steps: 3 model calls, 3 tool calls, ended answered
  step 1: search "descent engine maximum thrust throttle range" -> pages 366, 348, 386, 184
  step 1: search "DPS thrust 10 percent to 60 percent throttleable" -> pages 348, 366, 138
  step 2: search "Descent Propulsion Section performance and design data maximum engine thrust 10,500 pounds throttle range" -> pages 366, 348

Time 13.0 s, cost $0.0338
```

The same question in multi-modal mode took 4.9 s and $0.032, cited pages 365-366, and sent the images of pages 366,
386 and 184. `npm test` covers the argument parsing and the output ([demo/tests/ask.test.ts](demo/tests/ask.test.ts))
without calling a model.

## Run it

```sh
npm install
npm run typecheck
npm test          # the Worker's routes in workerd against a local D1, with scripted models
npm run search -- "a question"   # the agentic search loop: needs ANTHROPIC_API_KEY and a demo with PDFs (below)
npm run eval      # real models: needs evals/.dev.vars with ANTHROPIC_API_KEY, and wrangler login
```

### Run it on your machine

The demo Worker runs on your machine with `wrangler dev`, against a local D1 and local KV, with no Cloudflare account
and nothing of joelstevick.com. Workers AI and Vectorize have no local runtime, so
[demo/src/local-models.ts](demo/src/local-models.ts) stands in for them (a hashed bag of words, and vectors in local
KV); keyword search is the deployed pipeline's own. In one terminal:

```sh
npm run local     # the Worker at http://localhost:8787: applies demo/schema.sql to the local D1, then wrangler dev
```

In another:

```sh
npm run local:seed -- examples/pdfs/*.pdf   # a local demo with the sample lease and house rules; prints its key
claude mcp add --transport http my-docs http://localhost:8787/mcp/demo
ANTHROPIC_API_KEY=... npm run search -- "What does page 9 of lease.pdf say about ending the lease early?"
```

The first time Claude Code or the search loop connects, the consent page asks for the key the seed printed, keeps it in
a cookie for `localhost:8787`, and then asks you to allow access, as the site's page does. `npm run search` uses the
local Worker unless `MCP_URL` names another server, such as the site's, `https://joelstevick.com/mcp/demo`.
`ask_documents` needs `ANTHROPIC_API_KEY` in `demo/.dev.vars`; searching needs no model. The two sample PDFs in
[examples/pdfs/](examples/pdfs/) were written for this repository.

### Deploy your own copy

To deploy your own copy, create the D1 database, the Vectorize index (1,024 dimensions, cosine)
and the secrets (`ANTHROPIC_API_KEY`, and `DOCS_STORE_CLIENT_SECRET` for token exchange, a long random value of letters and digits such as
`openssl rand -hex 32` prints (the MCP server sends it in HTTP Basic without form-encoding it, so it must hold no
`%` or `+`), set with `npx wrangler secret put`), plus a KV namespace for the MCP server's OAuth store (`OAUTH_KV`), put their names in
`demo/wrangler.toml`, run the migrations in `demo/migrations/`, and drop the `MAILER` binding (it notifies
the site's owner of a demo's first upload). The page loads the site's stylesheet and scripts, which
are not included.

## License

MIT, © 2026 Joel Stevick, except `evals/corpus/` (see [LICENSE](LICENSE)).
