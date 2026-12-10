# Drafts of the dependent-hops set

How `evals/agentic/dependent.jsonl` was made, before any eval run on it.

1. A writer given only the corpus (`evals/corpus/apollo-lm/readings.json`) and the case format wrote
   `dependent-draft.jsonl` (15 two-page cases, 2 controls): each names its two pages (A, where the linking term is,
   and B, which the question names only indirectly) and the term, which is not in the question.
2. `npx tsx evals/agentic/reach.ts dependent-draft.jsonl dependent-reach.json` ran single-shot's own retrieval on each
   question (nearest by meaning fused with BM25, the Haiku rerank, widen), stopping before the answer. Page B was
   among the passages single-shot is given for all 15 (`dependent-reach.json`): in 40 pages, the question's own
   topic words reached it.
3. A second writer, told to share as few words and topics as possible with page B, wrote `dependent-draft2.jsonl`
   (25 two-page cases, 2 controls). `reach.ts` again (`dependent-reach2.json`): page B was not given for 9 of the 25.
4. `dependent.jsonl` is those 9 and the 2 controls, copied unchanged; 31 of the 40 two-page drafts were dropped.
   The rerank is a model call, so a case near the edge could reach page B on another run.
