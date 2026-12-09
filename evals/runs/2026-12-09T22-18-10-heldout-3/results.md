# Agentic search eval: 2026-12-09T22-18-10-heldout-3

Set: heldout (evals/agentic/heldout.jsonl). 15 cases (13 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.69 (cap $3); ledger total $4.25 of $10.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 13/13 | 2/2 | 15/15 | 15/15 | 15/15 | 2.5 | 1.0 | 0.0 | 4.0 s | $0.020 |
| agentic | 11/13 | 2/2 | 13/15 | 13/15 | 13/15 | 1.7 | 2.4 | 2.4 | 10.1 s | $0.027 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| ho-01 | follow | pass | 591, 597, 609 | pass | 591, 597, 609 | 2 | 2 | 11.2 s | $0.023 |
| ho-02 | follow | pass | 591, 597 | fail (ungrounded) |  | 2 | 2 | 10.1 s | $0.021 |
| ho-03 | follow | pass | 376, 417 | fail (ungrounded) |  | 2 | 2 | 7.5 s | $0.019 |
| ho-04 | follow | pass | 200, 201, 340, 354 | pass | 200, 354 | 3 | 3 | 11.2 s | $0.040 |
| ho-05 | follow | pass | 67, 307 | pass | 67, 307 | 2 | 2 | 7.8 s | $0.019 |
| ho-06 | follow | pass | 307, 319 | pass | 307, 319 | 5 | 5 | 18.8 s | $0.076 |
| ho-07 | follow | pass | 428, 439 | pass | 428, 439 | 3 | 2 | 10.4 s | $0.030 |
| ho-08 | follow | pass | 370, 385 | pass | 370, 385 | 2 | 1 | 3.9 s | $0.013 |
| ho-09 | compare | pass | 365, 370, 376, 385, 386, 417 | pass | 365, 385, 417 | 3 | 5 | 14.5 s | $0.048 |
| ho-10 | compare | pass | 365, 385, 386 | pass | 365, 386 | 2 | 2 | 18.0 s | $0.018 |
| ho-11 | compare | pass | 366, 386 | pass | 366, 386 | 2 | 3 | 11.1 s | $0.023 |
| ho-12 | combine | pass | 365, 366 | pass | 365, 366 | 2 | 2 | 7.7 s | $0.018 |
| ho-13 | combine | pass | 370, 385, 386 | pass | 370, 386 | 2 | 2 | 6.4 s | $0.019 |
| ho-14 | control | pass | 103 | pass | 103 | 2 | 2 | 8.3 s | $0.018 |
| ho-15 | control | pass | 311 | pass | 311 | 2 | 1 | 4.0 s | $0.014 |

## Agentic traces

**ho-01** (pass, answered): One switch failure in the explosive devices subsystem leaves the descent fuel and oxidizer tank pressure unchanged and eliminates descent engine testing. Which relay in the ED relay box does that switch energize?

- step 1: search("ED relay box relay energized by switch; failure prevents descent tank pressurization") -> pages 597, 591
- step 1: search("explosive devices subsystem switch failure descent engine testing not possible") -> pages 609, 597, 591

> The switch is the DES PRPLNT ISOL VLV switch. If it fails, the fuel and oxidizer tank pressure does not increase from the previous reading, the descent propulsion compatibility valves do not open, and descent engine testing is eliminated. This switch is labeled DESCENT TANK PROPELLANT COMPATIBILITY VALVES and energizes relay K15 in the ED relay box. K15's contacts route power to the descent engine propellant tank compatibility valves.

**ho-02** (fail, answered): The descent helium that is warmed in the fuel/helium heat exchanger is released by an explosive isolation valve. Which ED relay fires that valve, and how long after the descent engine-on command?

- step 1: search("descent helium explosive isolation valve fired ED relay after engine-on command") -> pages 597, 591
- step 1: search("fuel/helium heat exchanger supercritical helium descent pressurization") -> pages 354, 340, 597, 201, 370

_nothing shown: ungrounded_

**ho-03** (fail, answered): On the ascent propulsion flow diagram, a fuel interconnect line leads from the ascent fuel feed to another subsystem. What is that subsystem's propellant tank working pressure?

- step 1: search("ascent propulsion flow diagram fuel interconnect line") -> pages 376, 370, 597
- step 1: search("RCS propellant tank working pressure") -> pages 370, 365, 417, 386

_nothing shown: ungrounded_

**ho-04** (pass, answered): The latching valves that shut off descent helium flow in a leg whose pressure regulator fails open report their position on talkbacks. Through which circuit breaker are those talkbacks powered?

- step 1: search("descent helium latching valves talkback circuit breaker") -> pages 354, 201, 370, 340, 200
- step 1: search("helium regulator fails open, squib valves, latching solenoid valves talkbacks") -> pages 354, 370, 201, 376, 340
- step 2: read_page(200) -> pages 200

> The talkbacks are powered through the PROPUL TEMP/PRESS DISP-FLAGS circuit breaker. The valves in question are the helium isolation solenoid valves. They are latching valves that shut off helium flow through one leg if its pressure regulator fails open. A position indicator switch in each valve feeds the DESCENT He REG 1 and REG 2 talkbacks.

**ho-05** (pass, answered): Which assembly transfers the alignment optical telescope's angular measurements to the LM guidance computer, and how much does that assembly weigh?

- step 1: search("alignment optical telescope angular measurements transferred to LGC coupling data unit") -> pages 67, 307, 39
- step 1: search("AOT optical assembly weight") -> pages 307, 39, 67

> The computer control and reticle dimmer assembly (CCRD) transfers the alignment optical telescope's angular measurements to the LGC. It weighs 3 pounds.

**ho-06** (pass, answered): Telemetry measurement GG1040V is a reference voltage for one guidance assembly. How much does that assembly weigh?

- step 1: search("GG1040V reference voltage") -> pages 319, 461, 200, 609, 103
- step 2: read_page(319) -> pages 319
- step 3: search("120-vdc pulse torque reference voltage supplied by assembly") -> pages 319, 307, 103, 184, 461
- step 3: search("guidance assembly weight pounds") -> pages 307, 609, 311, 366
- step 4: search("pulse torque assembly IMU gyro accelerometer pulse torque reference") -> pages 319, 103, 307, 39

> The handbook doesn't say outright which assembly supplies GG1040V. I'm taking it to be the pulse torque assembly, because the measurement is the 120-vdc pulse torque reference voltage. The pulse torque assembly weighs 15 pounds.

**ho-07** (pass, answered): The units that receive 6.4 kpps sync pulses from the PCMTEA are fed from the 28-volt d-c buses through circuit breakers of what rating?

- step 1: search("6.4 kpps sync pulses from PCMTEA") -> pages 428, 340, 103, 196
- step 2: search("inverter fed from 28 vdc bus through circuit breaker amp 6.4 kpps sync") -> pages 439, 428

> The inverters, which receive the 6.4 kpps sync pulses from the PCMTEA, are fed from the 28-volt d-c buses through 30-amp circuit breakers. The LMP's bus feeds Inverter No. 2 through the EPS INV 2 breaker.

**ho-08** (pass, answered): In the ascent helium pressurization, one regulator normally holds the propellant tanks at their normal pressure after they are pressurized. Which regulator is it, and what outlet pressure, with tolerance, is it set to?

- step 1: search("ascent helium pressurization regulator outlet pressure psig") -> pages 385, 376, 370

> The upstream regulator in the primary flow path holds the propellant tanks at their normal pressure of 184 psia after pressurization. It is set to 184±4 psia.

**ho-09** (pass, answered): Compare the relief valve cracking (venting) pressures of the descent propulsion pressurization, the ascent propulsion pressurization and the RCS helium relief valves.

- step 1: search("descent propulsion helium relief valve cracking pressure") -> pages 365, 385, 370, 376
- step 1: search("ascent propulsion helium relief valve vent pressure") -> pages 385, 370, 376
- step 1: search("RCS helium relief valve cracking pressure") -> pages 385, 370, 365
- step 2: search("RCS propellant tank helium pressure relief valve psia") -> pages 417, 385, 365, 370
- step 2: search("reaction control system relief valve opens reseats") -> pages 417, 365, 385, 370

> The descent valve cracks at the highest pressure and the RCS valve at the lowest. The RCS valve's figure is labelled "venting pressure" rather than "cracking pressure".
> - **Descent propulsion:** the relief valve cracking pressure is 260 psi.
> - **Ascent propulsion:** the relief valve cracking pressure is 245 psia.
> - **RCS:** the relief valve venting pressure is 232 psia.

**ho-10** (pass, answered): What is the burst pressure of the descent propellant tanks versus the ascent propellant tanks?

- step 1: search("descent propellant tank burst pressure") -> pages 365, 370, 417, 376
- step 1: search("ascent propellant tank burst pressure") -> pages 417, 386, 365

> The descent propellant tanks have a burst pressure of 405 psia. The ascent propellant tanks have a burst pressure of 375 psia.

**ho-11** (pass, answered): Compare the combustion chamber pressure and the nozzle exit diameter of the descent engine and the ascent engine.

- step 1: search("descent engine combustion chamber pressure") -> pages 366, 386, 365
- step 1: search("ascent engine combustion chamber pressure") -> pages 376, 386, 366
- step 1: search("nozzle exit diameter descent engine ascent engine") -> pages 366, 386, 376, 361, 511

> The descent engine has the lower chamber pressure and the larger nozzle exit.
> - Combustion chamber pressure: the descent engine's nominal pressure is 103.4 psia. The ascent engine's is 120 psia.
> - Nozzle exit diameter: the descent engine's is 59 inches. The ascent engine's is 34 inches.

**ho-12** (pass, answered): What propellant bulk temperature limits apply before a descent engine start, and what propellant temperature range are the descent propellant tanks designed for?

- step 1: search("descent engine start propellant bulk temperature limits") -> pages 366, 386, 365, 417
- step 1: search("descent propellant tanks designed temperature range") -> pages 386, 365, 417, 366

> Before a descent engine start, propellant bulk temperatures must be between +50° and +75° F. If these limits are exceeded, the resulting rough combustion may harm engine-component performance, and ullage pressure limits may be exceeded. The descent propellant tanks are listed with a propellant temperature range of +50° to +90° F and a nominal propellant temperature of +70° F.

**ho-13** (pass, answered): When does the ascent propellant quantity caution light come on, and how much usable fuel does the ascent fuel tank hold?

- step 1: search("ascent propellant quantity caution light") -> pages 370, 715, 386, 597
- step 1: search("ascent fuel tank usable fuel capacity") -> pages 386, 417, 365, 385, 376

> The ASC QTY caution light comes on when the remaining propellant in either tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. The ascent fuel tank holds 1,937 pounds of usable fuel.

**ho-14** (pass, answered): How long must the abort sensor assembly warm up before it is operated?

- step 1: search("abort sensor assembly warm up before operation") -> pages 103, 348, 461
- step 1: search("ASA warmup time minutes") -> pages 103, 385, 82, 365

> The abort sensor assembly (ASA) must warm up for at least 25 minutes before it is operated. The warmup is done in warmup mode, with the AGS STATUS switch on panel 6 set to STANDBY.

**ho-15** (pass, answered): What is the radiated power of the rendezvous radar transponder?

- step 1: search("rendezvous radar transponder radiated power") -> pages 311, 39, 155, 428

> The radiated power of the rendezvous radar transponder is 300 mw.

## Single-shot answers

**ho-01** (pass): One switch failure in the explosive devices subsystem leaves the descent fuel and oxidizer tank pressure unchanged and eliminates descent engine testing. Which relay in the ED relay box does that switch energize?

> The switch is the DES PRPLNT ISOL VLV switch. Its failure leaves fuel and oxidizer tank pressure unchanged, the descent compatibility valves do not open, and descent engine testing is eliminated. That switch energizes relay K15 in the ED relay box.

**ho-02** (pass): The descent helium that is warmed in the fuel/helium heat exchanger is released by an explosive isolation valve. Which ED relay fires that valve, and how long after the descent engine-on command?

> The supercritical helium isolation valve is fired by relay K9 in the ED relay box. K9 is energized by the descent engine-on command from the CES, after a 1.3 ± 0.5 second delay.

**ho-03** (pass): On the ascent propulsion flow diagram, a fuel interconnect line leads from the ascent fuel feed to another subsystem. What is that subsystem's propellant tank working pressure?

> The fuel interconnect line on the ascent propulsion flow diagram leads through a filter and a valve to the RCS. The RCS propellant tank working pressure is 176 psia.

**ho-04** (pass): The latching valves that shut off descent helium flow in a leg whose pressure regulator fails open report their position on talkbacks. Through which circuit breaker are those talkbacks powered?

> The descent helium isolation valves send their position to the DESCENT He REG 1 and REG 2 talkbacks. The engine control schematic shows the DESCENT He REG 1 and REG 2 indicators powered from the LMP's 28-VDC bus through the PROPUL TEMP/PRESS DISP-FLAGS circuit breaker. A separate propulsion diagram shows the PROPUL DISP/ENG OVRD LOGIC breaker supplying 28-VDC power to the descent section's "indicators and talkbacks" in general. The PROPUL DES He REG - VENT breaker powers the valves themselves, not the talkbacks.

**ho-05** (pass): Which assembly transfers the alignment optical telescope's angular measurements to the LM guidance computer, and how much does that assembly weigh?

> The computer control and reticle dimmer assembly (CCRD) transfers the alignment optical telescope's angular measurements to the LGC. It weighs 3 pounds.

**ho-06** (pass): Telemetry measurement GG1040V is a reference voltage for one guidance assembly. How much does that assembly weigh?

> GG1040V is the 120-vdc pulse torque reference voltage. The assembly it belongs to is the pulse torque assembly, which weighs 15 pounds.

**ho-07** (pass): The units that receive 6.4 kpps sync pulses from the PCMTEA are fed from the 28-volt d-c buses through circuit breakers of what rating?

> The PCMTEA sends the 6.4 kpps sync pulses to the inverters. Each inverter is fed through a 30 AMP circuit breaker: EPS INV 2 from the LMP's 28-VDC bus to inverter no. 2, and EPS INV 1 from the CDR's 28-VDC bus to inverter no. 1.

**ho-08** (pass): In the ascent helium pressurization, one regulator normally holds the propellant tanks at their normal pressure after they are pressurized. Which regulator is it, and what outlet pressure, with tolerance, is it set to?

> The upstream regulator in the primary flow path is the one that holds the propellant tanks at their normal pressure of 184 psia. It is set to an outlet pressure of 184±4 psia.

**ho-09** (pass): Compare the relief valve cracking (venting) pressures of the descent propulsion pressurization, the ascent propulsion pressurization and the RCS helium relief valves.

> The three relief valves crack at different pressures, listed here:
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

> Before a descent engine start, the propellant bulk temperatures must be between +50° and +75° F. If those limits are exceeded, the resulting rough combustion may harm engine-component performance, and ullage pressure limits may be exceeded. The descent propellant tanks are designed for a propellant temperature range of +50° to +90° F.

**ho-13** (pass): When does the ascent propellant quantity caution light come on, and how much usable fuel does the ascent fuel tank hold?

> The ASC QTY caution light comes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. The ascent propulsion section lists usable fuel as 1,937 pounds.

**ho-14** (pass): How long must the abort sensor assembly warm up before it is operated?

> The abort sensor assembly must warm up for at least 25 minutes before operation. This is done in warmup mode, with the AGS STATUS switch on panel 6 set to STANDBY.

**ho-15** (pass): What is the radiated power of the rendezvous radar transponder?

> The rendezvous radar transponder has a radiated power of 300 mw.

