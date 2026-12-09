# Agentic search eval: 2026-12-09T22-11-03-heldout-1

Set: heldout (evals/agentic/heldout.jsonl). 15 cases (13 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.68 (cap $3); ledger total $2.90 of $10.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 13/13 | 2/2 | 15/15 | 15/15 | 15/15 | 2.4 | 1.0 | 0.0 | 4.4 s | $0.019 |
| agentic | 11/13 | 2/2 | 13/15 | 13/15 | 13/15 | 1.7 | 2.3 | 2.3 | 9.2 s | $0.026 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| ho-01 | follow | pass | 591, 597, 609 | pass | 591, 609 | 2 | 2 | 8.0 s | $0.020 |
| ho-02 | follow | pass | 591, 597 | pass | 591, 597 | 2 | 2 | 8.5 s | $0.021 |
| ho-03 | follow | pass | 376, 417 | pass | 376, 417 | 2 | 2 | 7.5 s | $0.019 |
| ho-04 | follow | pass | 200, 201, 354 | pass | 200, 340, 354 | 4 | 5 | 20.7 s | $0.070 |
| ho-05 | follow | pass | 67, 307 | pass | 67, 307 | 2 | 2 | 9.3 s | $0.019 |
| ho-06 | follow | pass | 307, 319 | pass | 307, 319 | 4 | 4 | 14.2 s | $0.057 |
| ho-07 | follow | pass | 428, 439 | pass | 428, 439 | 3 | 2 | 9.8 s | $0.030 |
| ho-08 | follow | pass | 370, 385 | pass | 370, 385 | 2 | 1 | 4.5 s | $0.013 |
| ho-09 | compare | pass | 365, 370, 376, 385, 386, 417 | fail (ungrounded) | 365 | 2 | 3 | 9.2 s | $0.025 |
| ho-10 | compare | pass | 365, 385, 386 | fail (ungrounded) |  | 2 | 2 | 9.5 s | $0.019 |
| ho-11 | compare | pass | 366, 386 | pass | 366, 386 | 2 | 3 | 9.8 s | $0.023 |
| ho-12 | combine | pass | 365, 366 | pass | 365, 366 | 2 | 2 | 8.7 s | $0.019 |
| ho-13 | combine | pass | 370, 385, 386 | pass | 370, 386 | 2 | 2 | 6.0 s | $0.019 |
| ho-14 | control | pass | 103 | pass | 103 | 2 | 2 | 6.8 s | $0.018 |
| ho-15 | control | pass | 311 | pass | 311 | 2 | 1 | 5.0 s | $0.013 |

## Agentic traces

**ho-01** (pass, answered): One switch failure in the explosive devices subsystem leaves the descent fuel and oxidizer tank pressure unchanged and eliminates descent engine testing. Which relay in the ED relay box does that switch energize?

- step 1: search("ED relay box relay energized by switch failure descent tank pressure") -> pages 597, 591
- step 1: search("explosive devices subsystem switch failure descent engine testing eliminated") -> pages 609, 591, 461, 196

> The DES PRPLNT ISOL VLV switch is the one that fails this way. It energizes relay K15 in the ED relay box.

**ho-02** (pass, answered): The descent helium that is warmed in the fuel/helium heat exchanger is released by an explosive isolation valve. Which ED relay fires that valve, and how long after the descent engine-on command?

- step 1: search("descent helium explosive isolation valve fired ED relay after engine-on command") -> pages 597, 591
- step 1: search("fuel/helium heat exchanger supercritical helium explosive valve") -> pages 354, 201, 340

> Relay K9 fires it, 1.3 ± 0.5 seconds after the descent engine-on command. Relay K9 is energized by the descent engine-on command from the CES, with a 1.3 ± 0.5 second delay. The K9 contacts route power to the supercritical helium isolation valve. The descent engine-on command with that delay is labeled as descent propellant pressurization (supercritical helium) and energizes K9.

**ho-03** (pass, answered): On the ascent propulsion flow diagram, a fuel interconnect line leads from the ascent fuel feed to another subsystem. What is that subsystem's propellant tank working pressure?

- step 1: search("ascent propulsion flow diagram fuel interconnect line") -> pages 376, 386, 348
- step 1: search("RCS propellant tank working pressure") -> pages 370, 386, 417, 365

> The fuel interconnect line on the ascent propulsion flow diagram leads through a filter and a valve to the RCS. The RCS propellant tank working pressure is 176 psia.

**ho-04** (pass, answered): The latching valves that shut off descent helium flow in a leg whose pressure regulator fails open report their position on talkbacks. Through which circuit breaker are those talkbacks powered?

- step 1: search("descent helium latching valves talkback circuit breaker") -> pages 354, 201, 370, 340
- step 1: search("DESCENT HELIUM regulator fails open, latching valve closed, talkback") -> pages 354, 370, 376
- step 2: search("DES He REG talkbacks powered through PROPUL DISP/ENG OVRD LOGIC circuit breaker") -> pages 340, 200, 376, 201
- step 3: read_page(200) -> pages 200
- step 3: search("PROPUL TEMP/PRESS DISP-FLAGS circuit breaker talkbacks") -> pages 200, 340, 376, 354, 597

> The DESCENT He REG 1 and REG 2 talkbacks show whether each helium isolation valve is closed (barber pole) or open (gray). On the descent engine control schematic, the indicator panel that holds these talkbacks is powered from the LMP's 28-VDC bus through the PROPUL TEMP/PRESS DISP-FLAGS circuit breaker. A separate propulsion diagram says the PROPUL DISP/ENG OVRD LOGIC breaker supplies 28-VDC power to the descent section's indicators and talkbacks in general. It does not name the helium regulator talkbacks specifically.

**ho-05** (pass, answered): Which assembly transfers the alignment optical telescope's angular measurements to the LM guidance computer, and how much does that assembly weigh?

- step 1: search("alignment optical telescope angular measurements to LM guidance computer") -> pages 67, 307, 39
- step 1: search("AOT shaft and trunnion angles transferred to LGC, assembly weight") -> pages 67, 307, 171

> The computer control and reticle dimmer assembly (CCRD) transfers the alignment optical telescope's angular measurements to the LM guidance computer. It weighs 3 pounds.

**ho-06** (pass, answered): Telemetry measurement GG1040V is a reference voltage for one guidance assembly. How much does that assembly weigh?

- step 1: search("GG1040V reference voltage") -> pages 319, 461, 200, 609
- step 2: search("120-vdc pulse torque reference voltage supplied by assembly") -> pages 319, 307, 103, 184, 461
- step 2: search("guidance assembly weight pounds") -> pages 307, 39, 366
- step 3: search("pulse torque assembly 120 vdc reference IMU gyro torquing") -> pages 319, 67, 307

> The pulse torque assembly weighs 15 pounds. The handbook describes GG1040V as the 120-vdc pulse torque reference voltage.

**ho-07** (pass, answered): The units that receive 6.4 kpps sync pulses from the PCMTEA are fed from the 28-volt d-c buses through circuit breakers of what rating?

- step 1: search("6.4 kpps sync pulses from PCMTEA") -> pages 428, 340, 103
- step 2: search("inverter 28-volt d-c bus circuit breaker amp, sync pulses PCMTEA") -> pages 439, 428, 461

> The units that receive the 6.4 kpps sync pulses from the PCMTEA are the inverters. They are fed from the 28-volt d-c buses through 30-amp circuit breakers. Inverter No. 1 is fed from the Commander's bus through the EPS INV 1 breaker.

**ho-08** (pass, answered): In the ascent helium pressurization, one regulator normally holds the propellant tanks at their normal pressure after they are pressurized. Which regulator is it, and what outlet pressure, with tolerance, is it set to?

- step 1: search("ascent helium pressurization regulator outlet pressure propellant tanks") -> pages 370, 376, 385

> The regulator is the upstream regulator in the primary flow path, which holds the propellant tanks at their normal pressure of 184 psia after pressurization. Its outlet pressure is set to 184±4 psia.

**ho-09** (fail, answered): Compare the relief valve cracking (venting) pressures of the descent propulsion pressurization, the ascent propulsion pressurization and the RCS helium relief valves.

- step 1: search("descent propulsion helium relief valve cracking pressure") -> pages 365, 385, 370, 376
- step 1: search("ascent propulsion helium relief valve vent pressure") -> pages 385, 370, 376
- step 1: search("RCS helium relief valve cracking pressure") -> pages 385, 370, 365, 417

> Of the three, the descent relief valve cracks at the highest pressure and the RCS valve at the lowest.
> - **Descent propulsion:** The relief valve cracking pressure is 260 psi.

**ho-10** (fail, answered): What is the burst pressure of the descent propellant tanks versus the ascent propellant tanks?

- step 1: search("descent propellant tank burst pressure") -> pages 365, 370, 417, 376
- step 1: search("ascent propellant tank burst pressure") -> pages 417, 386, 365

_nothing shown: ungrounded_

**ho-11** (pass, answered): Compare the combustion chamber pressure and the nozzle exit diameter of the descent engine and the ascent engine.

- step 1: search("descent engine combustion chamber pressure") -> pages 366, 386, 376
- step 1: search("ascent engine combustion chamber pressure") -> pages 376, 386
- step 1: search("nozzle exit diameter descent engine ascent engine") -> pages 366, 386, 376, 361, 511

> The descent engine has a lower chamber pressure than the ascent engine, but a larger nozzle exit diameter.
> - **Combustion chamber pressure:** The descent engine's nominal pressure is 103.4 psia. The ascent engine's is 120 psia.
> - **Nozzle exit diameter:** The descent engine's is 59 inches. The ascent engine's is 34 inches.

**ho-12** (pass, answered): What propellant bulk temperature limits apply before a descent engine start, and what propellant temperature range are the descent propellant tanks designed for?

- step 1: search("descent engine start propellant bulk temperature limits") -> pages 366, 386, 365, 417
- step 1: search("descent propellant tanks designed temperature range") -> pages 365, 386, 417, 366, 385

> Propellant bulk temperatures before a descent engine start must be between +50° and +75° F. The descent propellant tanks are designed for a propellant temperature range of +50° to +90° F, with a nominal temperature of +70° F.

**ho-13** (pass, answered): When does the ascent propellant quantity caution light come on, and how much usable fuel does the ascent fuel tank hold?

- step 1: search("ascent propellant quantity caution light") -> pages 370, 715, 386, 597
- step 1: search("ascent fuel tank usable fuel capacity") -> pages 386, 365, 417, 385, 376

> The ASC QTY caution light (panel 2) comes on when the remaining propellant in either tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. The ascent propulsion section holds 1,937 pounds of usable fuel.

**ho-14** (pass, answered): How long must the abort sensor assembly warm up before it is operated?

- step 1: search("abort sensor assembly warm up time") -> pages 103, 461, 370
- step 1: search("ASA warmup before operation") -> pages 103, 348, 405

> The abort sensor assembly (ASA) must warm up for at least 25 minutes before it is operated. The warmup is done in the warmup mode, with the AGS STATUS switch on panel 6 set to STANDBY.

**ho-15** (pass, answered): What is the radiated power of the rendezvous radar transponder?

- step 1: search("rendezvous radar transponder radiated power") -> pages 311, 39, 155, 428

> The transponder's radiated power is 300 mw.

## Single-shot answers

**ho-01** (pass): One switch failure in the explosive devices subsystem leaves the descent fuel and oxidizer tank pressure unchanged and eliminates descent engine testing. Which relay in the ED relay box does that switch energize?

> The failing switch is the DES PRPLNT ISOL VLV switch. If it fails, the fuel and oxidizer tank pressure does not rise from the previous reading, the descent compatibility valves do not open, and descent engine testing is eliminated. That switch energizes relay K15 in the ED relay box. K15 routes power to the descent engine propellant tank compatibility valves.

**ho-02** (pass): The descent helium that is warmed in the fuel/helium heat exchanger is released by an explosive isolation valve. Which ED relay fires that valve, and how long after the descent engine-on command?

> The valve is the supercritical helium isolation valve, and relay K9 fires it. K9 is energized by the descent engine-on command from the CES, after a delay of 1.3 ± 0.5 seconds.

**ho-03** (pass): On the ascent propulsion flow diagram, a fuel interconnect line leads from the ascent fuel feed to another subsystem. What is that subsystem's propellant tank working pressure?

> The subsystem is the RCS, since the fuel interconnect line on the ascent propulsion flow diagram leads through a filter and a valve to the RCS. Its propellant tank working pressure is 176 psia.

**ho-04** (pass): The latching valves that shut off descent helium flow in a leg whose pressure regulator fails open report their position on talkbacks. Through which circuit breaker are those talkbacks powered?

> The DESCENT He REG 1 and REG 2 talkbacks show whether each helium isolation valve is closed (barber-pole) or open (gray). The schematic shows the panel holding the DESCENT He REG 1 and REG 2 indicators powered from the LMP's 28-VDC bus through the PROPUL TEMP/PRESS DISP-FLAGS circuit breaker.

**ho-05** (pass): Which assembly transfers the alignment optical telescope's angular measurements to the LM guidance computer, and how much does that assembly weigh?

> The computer control and reticle dimmer assembly (CCRD) transfers the alignment optical telescope's angular measurements to the LM guidance computer. It weighs 3 pounds.

**ho-06** (pass): Telemetry measurement GG1040V is a reference voltage for one guidance assembly. How much does that assembly weigh?

> The GG1040V measurement is the 120-vdc pulse torque reference voltage. The pulse torque assembly weighs 15 pounds.

**ho-07** (pass): The units that receive 6.4 kpps sync pulses from the PCMTEA are fed from the 28-volt d-c buses through circuit breakers of what rating?

> The PCMTEA sends the 6.4 kpps sync pulses to the inverters. Each inverter is fed from a 28-volt d-c bus through a 30 AMP circuit breaker: EPS INV 2 from the LMP's bus to inverter no. 2, and EPS INV 1 from the CDR's bus to inverter no. 1.

**ho-08** (pass): In the ascent helium pressurization, one regulator normally holds the propellant tanks at their normal pressure after they are pressurized. Which regulator is it, and what outlet pressure, with tolerance, is it set to?

> The upstream regulator in the primary flow path normally holds the propellant tanks at their normal pressure of 184 psia. It is set to an outlet pressure of 184±4 psia.

**ho-09** (pass): Compare the relief valve cracking (venting) pressures of the descent propulsion pressurization, the ascent propulsion pressurization and the RCS helium relief valves.

> The three relief valves crack (vent) at different pressures:
> - Descent propulsion pressurization: the relief valve cracking pressure is 260 psi.
> - Ascent propulsion pressurization: the relief valve cracking pressure is 245 psia.
> - RCS helium: the relief valve venting pressure is 232 psia.

**ho-10** (pass): What is the burst pressure of the descent propellant tanks versus the ascent propellant tanks?

> The descent propellant tanks have a burst pressure of 405 psia. The ascent propellant tanks have a burst pressure of 375 psia.

**ho-11** (pass): Compare the combustion chamber pressure and the nozzle exit diameter of the descent engine and the ascent engine.

> - The descent engine's nominal combustion chamber pressure is 103.4 psia.
> - The ascent engine's combustion chamber pressure is 120 psia.
> - The descent engine's nozzle exit diameter is 59 inches.
> - The ascent engine's nozzle exit diameter is 34 inches.

**ho-12** (pass): What propellant bulk temperature limits apply before a descent engine start, and what propellant temperature range are the descent propellant tanks designed for?

> Before a descent engine start, the propellant bulk temperatures must be between +50° and +75° F. If these limits are exceeded, the resulting rough combustion may harm engine-component performance, and ullage pressure limits may be exceeded. The descent propellant tanks are designed for a propellant temperature range of +50° to +90° F.

**ho-13** (pass): When does the ascent propellant quantity caution light come on, and how much usable fuel does the ascent fuel tank hold?

> The ASC QTY caution light comes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. The ascent fuel tank holds 1,937 pounds of usable fuel.

**ho-14** (pass): How long must the abort sensor assembly warm up before it is operated?

> The abort sensor assembly must warm up for at least 25 minutes before it is operated. This warmup is done in the warmup mode, with the AGS STATUS switch on panel 6 set to STANDBY.

**ho-15** (pass): What is the radiated power of the rendezvous radar transponder?

> The rendezvous radar transponder has a radiated power of 300 mw.

