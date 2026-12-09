# Agentic search eval: 2026-12-09T21-23-41-smoke

2 cases (2 needing two or more pages, 0 single-page controls), each asked single-shot and agentic. Spend $0.08 (cap $2); ledger total $0.08 of $5.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (a whole term with its unit) and, for every fact, its page cited. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 2/2 | 0/0 | 2/2 | 2/2 | 2/2 | 3.0 | 1.0 | 0.0 | 3.4 s | $0.021 |
| agentic | 2/2 | 0/0 | 2/2 | 2/2 | 2/2 | 2.5 | 2.0 | 2.0 | 8.9 s | $0.020 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| ag-01 | compare | pass | 365, 370, 385, 386 | pass | 365, 376, 385 | 2 | 2 | 8.3 s | $0.018 |
| ag-09 | follow | pass | 184, 428 | pass | 184, 428 | 2 | 2 | 9.5 s | $0.022 |

## Agentic traces

**ag-01** (pass, answered): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

- step 1: search("descent propulsion helium pressurization relief valve cracking pressure") -> pages 385, 365, 370, 376
- step 1: search("ascent propulsion helium pressurization relief valve cracking pressure") -> pages 376, 370, 385, 365

> The ascent propulsion section's relief valve opens at the lower pressure.
> - **Ascent propulsion section:** its relief valve cracking pressure is 245 psia.
> - **Descent propulsion section:** its relief valve cracking pressure is 260 psi.

**ag-09** (pass, answered): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

- step 1: search("DECA power supply receives 115-volt 400-cps from EPS and d-c power") -> pages 184, 428
- step 1: search("EPS inverters sync pulse rate from DECA") -> pages 428, 439, 184, 196

> The DECA's power supply also receives ±15 V d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS, sent from the PCMTEA.

## Single-shot answers

**ag-01** (pass): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

> The ascent propulsion section's relief valve opens at the lower pressure. Its cracking pressure is 245 psia, while the descent section's is 260 psi.

**ag-09** (pass): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

> Besides the 115-volt, 400-cps power from the EPS, the DECA's power supply receives +15- and -15-volt d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS, sent from the PCMTEA.

