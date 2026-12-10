# Agentic search eval: 2026-12-10T09-38-06-dependent-2

Set: dependent (evals/agentic/dependent.jsonl). 11 cases (9 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.65 (cap $3); ledger total $9.50 of $12.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 0/9 | 2/2 | 2/11 | 2/11 | 2/11 | 1.0 | 1.0 | 0.0 | 4.2 s | $0.021 |
| agentic | 7/9 | 2/2 | 9/11 | 9/11 | 9/11 | 1.6 | 2.9 | 2.7 | 8.4 s | $0.038 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| dk-01 | follow | fail | 591 | pass | 591, 609 | 3 | 3 | 10.7 s | $0.040 |
| dk-02 | follow | fail | 67 | pass | 67, 307 | 2 | 2 | 8.4 s | $0.020 |
| dk-05 | follow | fail | 155 | pass | 39, 155 | 3 | 3 | 7.0 s | $0.030 |
| dk-06 | follow | fail (empty) |  | fail | 184, 361 | 3 | 3 | 11.0 s | $0.040 |
| dk-11 | follow | fail | 370 | pass | 370, 715 | 3 | 3 | 8.3 s | $0.033 |
| dk-18 | follow | fail | 365, 366 | pass | 366, 715 | 3 | 3 | 6.7 s | $0.037 |
| dk-19 | follow | fail | 340 | pass | 340, 461 | 7 | 7 | 18.6 s | $0.154 |
| dk-21 | follow | fail | 591 | pass | 591, 609 | 2 | 2 | 6.7 s | $0.021 |
| dk-22 | follow | fail | 370 | fail (ungrounded) |  | 2 | 2 | 5.7 s | $0.019 |
| dk-26 | control | pass | 365 | pass | 365 | 2 | 1 | 3.6 s | $0.013 |
| dk-27 | control | pass | 386 | pass | 386 | 2 | 1 | 5.5 s | $0.012 |

## Agentic traces

**dk-01** (pass, answered): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

- step 1: search("functional diagram FUNCTIONS landing gear deployment RCS propellant pressurization relay contacts K1") -> pages 591, 597
- step 1: search("explosive devices relay contact K1 weight each") -> pages 597, 591
- step 2: search("ED battery weight pounds each, located in ascent stage") -> pages 591, 609, 511, 385

> Relay contact K1 is fed by ED Battery A, which is located in the ascent stage. K1 then passes power through a circuit breaker to the ED 28-VDC BUS, and that bus feeds the RELAY CONTACTS block. Each ED battery weighs 3.50 pounds filled.

**dk-02** (pass, answered): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

- step 1: search("MARK X, MARK Y, REJECT pushbuttons AOT guard") -> pages 67, 180, 348
- step 1: search("optical sight marking pushbutton box weight") -> pages 307, 67

> The box is the computer control and reticle dimmer assembly (CCRD), which is mounted on the AOT guard. Its controls include REJECT, MARK Y and MARK X. It transfers the astronaut's AOT measurements to the LGC. The table row that gives 3 pounds is cut off, so I read it as the weight of this assembly.

**dk-05** (pass, answered): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

- step 1: search("antenna trunnion shaft coverage mechanical restriction area") -> pages 155, 361, 171
- step 2: search("rendezvous radar antenna location on LM exterior mounted") -> pages 39, 155, 67
- step 2: read_page(155) -> pages 155

> It is the rendezvous radar antenna. It is shown on top of the ascent stage.
> - Its shaft (pitch) coverage is 130°.
> - Its trunnion has a mechanical restriction area between the 250° and 290° hardstops.

**dk-06** (fail, answered): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

- step 1: search("gimbal ring four trunnion subassemblies plane of combustion chamber throat") -> pages 361, 348, 340, 200
- step 1: search("gimbal drive actuators ac power DECA voltage frequency") -> pages 184, 39, 461, 340
- step 2: search("GDA motor power supplied from DECA 115 volts 400 Hz") -> pages 184, 428, 201

> The two gimbal drive actuators get their alternating current from the DECA (Descent Engine Control Assembly) power supply. It supplies them with 115 V at 400 cycles per second. The gimbal ring is the rectangular beam frame with four trunnion subassemblies at the plane of the combustion chamber throat. The two gimbal drive actuators are the pitch and roll gimbal actuators.

**dk-11** (pass, answered): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

- step 1: search("ascent helium regulator failure manifold pressure 220 psia caution light") -> pages 370, 376, 385
- step 1: search("ASC PRESS warning light panel 2 helium manifold pressure") -> pages 370, 376, 385
- step 2: search("caution lights panel 2 color yellow ASC HI REG") -> pages 370, 715, 200

> The ASC HI REG caution light on panel 2 comes on. Caution lights are aviation yellow, so it is yellow.

**dk-18** (pass, answered): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

- step 1: search("deployed before descent engine firing to avoid plume damage; locking indicator visible") -> pages 366, 591, 200, 715, 196
- step 1: search("landing gear deployment uplock, downlock indicator") -> pages 591, 597, 609
- step 2: search("landing gear deployment lock indicator sight window / locked visible from outside") -> pages 715, 366, 591

> The landing gear must be deployed before descent engine firing. If it isn't, it would be in the path of the descent engine plume and would be damaged. The landing gear down-lock mechanism is lit by a red phosphorescent coating, which makes it visible from outside.

**dk-19** (pass, answered): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

- step 1: search("TRANS-DUCER PWR switch descent propulsion") -> pages 340, 597, 609, 366
- step 1: search("PQGS DES He REG VENT switch panel location") -> pages 200, 201, 340, 376
- step 2: search("INST SIG SENSOR circuit breaker panel location") -> pages 461, 340, 428, 200
- step 3: search("panel 16 circuit breakers located cabin") -> pages 461, 340, 405, 439, 428
- step 4: search("panel 16 right side console LM pilot circuit breaker panel mounted") -> pages 340, 376, 461, 439, 200
- step 5: search("circuit breakers panels 11 and 16 located on cabin wall left right of crewmen") -> pages 405, 461, 511
- step 6: search("panel 16 LM pilot side circuit breaker panel") -> pages 461, 340, 405

> The 28-VDC TRANS-DUCER PWR to the descent propulsion section comes through the INST SIG SENSOR circuit breaker, not a switch. It sits with the PROPUL PQGS and PROPUL DES He REG - VENT breakers in the electrical power subsystem group. The INST: SIG SENSOR circuit breaker is on panel 16.

**dk-21** (pass, answered): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

- step 1: search("MASTER ARM switch relay box K1 relay contacts") -> pages 591, 597
- step 1: search("RELAY CONTACTS K1 unloaded voltage") -> pages 609, 591, 597, 200

> ED Battery A feeds relay contact K1. It sits in the ascent stage, and its feed goes through K1 and a circuit breaker to the ED 28-VDC BUS ahead of the RELAY CONTACTS block. The ED batteries (systems A and B) have an open-circuit voltage of 37.1 volts dc.

**dk-22** (fail, answered): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

- step 1: search("ascent propellant low level light 10 seconds engine operation") -> pages 370, 376, 386, 597, 591
- step 1: search("panel 2 annunciator lights brightness dimming control") -> pages 715

_nothing shown: ungrounded_

**dk-26** (pass, answered): How many pounds of oxidizer in total do the descent propellant tanks hold?

- step 1: search("descent propellant tanks oxidizer total pounds") -> pages 365, 386, 417

> The descent propellant tanks hold 11,067 pounds of oxidizer in total. Of that, 10,730 pounds is usable and 336.4 pounds is unusable.

**dk-27** (pass, answered): How long does the ascent engine take from start to 90% of rated thrust?

- step 1: search("ascent engine thrust buildup to 90% rated thrust time") -> pages 386, 376, 366

> The ascent engine takes 0.310 second from engine start to 90% of rated thrust.

## Single-shot answers

**dk-01** (fail): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

> ED Battery A, located in the ascent stage, feeds through relay contact K1 and a circuit breaker to the ED 28-VDC bus. That bus then feeds the RELAY CONTACTS block.

**dk-02** (fail): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

> The box mounted on the AOT guard is the computer control and reticle dimmer assembly (CCRD). It carries the REJECT, MARK Y and MARK X controls. It transfers the astronaut's AOT measurements to the LGC.

**dk-05** (fail): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

> The dish is the rendezvous radar antenna, shown in its antenna orientation No. I figure with shaft (pitch) coverage of 130°. On its trunnion, the mechanical restriction area is the shaded sector between the 250° hardstop and the 290° hardstop.

**dk-06** (fail): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

_nothing shown: empty_

**dk-11** (fail): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

> If both regulators in one ascent helium flow path fail open, the helium manifold pressure rises above the acceptable limit of 220 psia. That causes the ASC HI REG caution light on panel 2 to go on.

**dk-18** (fail): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

> The landing gear must be deployed before descent engine firing. If it is not deployed, it would be in the path of the descent engine plume and would be damaged.

**dk-19** (fail): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

> The INST SIG SENSOR circuit breaker supplies the 28-VDC TRANS-DUCER PWR to the Descent Propulsion Section. It is grouped in the same electrical power box as the PROPUL PQGS and PROPUL DES He REG - VENT breakers.

**dk-21** (fail): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

> In the ED relay box, ED BATTERY A (located in the ascent stage) feeds through relay contact K1 and a circuit breaker to the ED 28-VDC BUS. That ED 28-VDC BUS then feeds the RELAY CONTACTS block.

**dk-22** (fail): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

> The ASC QTY caution light on panel 2 goes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. This light is inhibited when the ascent engine is not operating.

**dk-26** (pass): How many pounds of oxidizer in total do the descent propellant tanks hold?

> The descent propellant tanks hold 11,067 pounds of oxidizer in total.

**dk-27** (pass): How long does the ascent engine take from start to 90% of rated thrust?

> The ascent engine takes 0.310 second from engine start to 90% of rated thrust.

