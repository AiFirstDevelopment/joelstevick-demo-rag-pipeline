# Agentic search eval: 2026-12-10T09-40-32-dependent-3

Set: dependent (evals/agentic/dependent.jsonl). 11 cases (9 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.50 (cap $3); ledger total $10.00 of $12.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 0/9 | 2/2 | 2/11 | 2/11 | 2/11 | 1.0 | 1.0 | 0.0 | 4.0 s | $0.021 |
| agentic | 7/9 | 2/2 | 9/11 | 9/11 | 9/11 | 1.7 | 2.4 | 2.1 | 6.8 s | $0.024 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| dk-01 | follow | fail | 591 | pass | 591, 609 | 2 | 2 | 7.8 s | $0.021 |
| dk-02 | follow | fail | 67 | fail (ungrounded) |  | 2 | 2 | 6.6 s | $0.020 |
| dk-05 | follow | fail | 155 | pass | 39, 155 | 3 | 2 | 7.8 s | $0.028 |
| dk-06 | follow | fail (empty) |  | fail | 184, 361 | 2 | 2 | 7.3 s | $0.020 |
| dk-11 | follow | fail | 370 | pass | 370, 715 | 4 | 4 | 9.7 s | $0.051 |
| dk-18 | follow | fail | 365, 366 | pass | 366, 715 | 2 | 2 | 5.5 s | $0.021 |
| dk-19 | follow | fail | 340 | pass | 340, 461 | 3 | 3 | 7.7 s | $0.039 |
| dk-21 | follow | fail | 591 | pass | 591, 597, 609 | 2 | 2 | 6.9 s | $0.021 |
| dk-22 | follow | fail | 370 | pass | 370, 715 | 2 | 2 | 6.3 s | $0.020 |
| dk-26 | control | pass | 365 | pass | 365 | 2 | 1 | 5.4 s | $0.013 |
| dk-27 | control | pass | 386 | pass | 386 | 2 | 1 | 3.5 s | $0.012 |

## Agentic traces

**dk-01** (pass, answered): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

- step 1: search("functional diagram FUNCTIONS landing gear deployment RCS propellant pressurization relay contacts K1") -> pages 591, 597
- step 1: search("explosive devices relay contact K1 RELAY CONTACTS weight each") -> pages 609, 591, 597

> ED Battery A feeds relay contact K1. It is located in the ascent stage. Each filled battery weighs 3.50 pounds.

**dk-02** (fail, answered): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

- step 1: search("MARK X, MARK Y, REJECT buttons AOT guard mounted") -> pages 67, 180, 39, 138
- step 1: search("optics control panel weight pounds mark buttons LGC") -> pages 307, 39, 67

_nothing shown: ungrounded_

**dk-05** (pass, answered): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

- step 1: search("antenna trunnion shaft coverage mechanical restriction area") -> pages 155, 361, 171
- step 2: search("rendezvous radar antenna location on LM, mounted on forward/ascent stage") -> pages 39, 155, 311

> It is the rendezvous radar antenna. The shaft (pitch) coverage of 130° and the trunnion mechanical restriction area between 250° and 290° (both hardstops) are in the antenna orientation No. I figure. The rendezvous radar antenna assembly sits on top of the ascent stage.

**dk-06** (fail, answered): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

- step 1: search("gimbal ring four trunnion subassemblies combustion chamber throat") -> pages 361, 366, 386, 348
- step 1: search("gimbal drive actuator ac power DECA 115 volts 400 Hz") -> pages 340, 184, 39

> The gimbal drive actuators get their AC from the descent engine control assembly (DECA). Its power supply block passes on 115 V at 400 cps to them. The gimbal ring is the rectangular beam frame with four trunnion subassemblies, located at the plane of the combustion chamber throat. There are two gimbal drive actuators, one for the pitch gimbal and one for the roll gimbal.

**dk-11** (pass, answered): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

- step 1: search("ascent helium regulators fail open manifold pressure 220 psia relief caution light") -> pages 370, 385, 417
- step 1: search("ascent helium pressure panel 2 warning light ASC PRESS") -> pages 370, 376, 597
- step 2: search("caution lights color yellow panel 2 ASC HI REG") -> pages 370, 715, 200
- step 3: search("component caution lights panel 2 yellow ASC HI REG RCS TCA") -> pages 370, 715, 200

> The ASC HI REG caution light on panel 2 comes on. Caution lights are aviation yellow.

**dk-18** (pass, answered): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

- step 1: search("deployed before descent engine firing to prevent damage from engine plume; lock indicated visible from outside") -> pages 366, 715, 591, 196, 348
- step 1: search("landing gear deployment uplock downlock indicator visible") -> pages 591, 597, 200

> The landing gear must be deployed before the descent engine fires. If it were not, it would sit in the path of the engine plume and be damaged. Its down-lock mechanism is lit by a red phosphorescent coating, which makes it visible from outside.

**dk-19** (pass, answered): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

- step 1: search("TRANS-DUCER PWR switch descent propulsion") -> pages 340, 597, 609, 366
- step 1: search("PQGS DES He REG VENT switches panel") -> pages 201, 200, 340, 376
- step 2: search("INST SIG SENSOR circuit breaker panel location") -> pages 461, 340, 428, 200

> The TRANS-DUCER PWR feed comes from a circuit breaker, not a switch. It is the INST (SIG SENSOR) breaker, which supplies 28-VDC TRANS-DUCER PWR to the Descent Propulsion Section. It sits alongside the PROPUL PQGS and PROPUL DES He REG - VENT breakers. The INST: SIG SENSOR circuit breaker is on panel 16.

**dk-21** (pass, answered): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

- step 1: search("MASTER ARM switch relay box K1 relay contacts") -> pages 591, 597, 370
- step 1: search("RELAY CONTACTS K1 unloaded voltage") -> pages 609, 591, 597, 200

> ED battery A feeds relay contact K1 ahead of the RELAY CONTACTS block. The ED batteries' open-circuit voltage is 37.1 volts dc.
> - The ED relay box A is where the MASTER ARM relay K1 sits, and ED BATTERY A is located in the ascent stage.
> - K1 passes the battery's output through a circuit breaker to the ED 28-VDC BUS, which feeds the RELAY CONTACTS block.

**dk-22** (pass, answered): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

- step 1: search("ascent propellant low level light 10 seconds of engine operation panel 2") -> pages 370, 376, 597, 591
- step 1: search("annunciator indicator brightness dimming control panel 2") -> pages 715, 200

> The ASC QTY caution light on panel 2 goes on when either propellant tank has only enough left for 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. Caution lights of this kind have a continuous brightness adjustment from 1.5±0.5 foot-lamberts.

**dk-26** (pass, answered): How many pounds of oxidizer in total do the descent propellant tanks hold?

- step 1: search("descent propellant tanks oxidizer total pounds") -> pages 365, 386, 417

> The descent propellant tanks hold 11,067 pounds of oxidizer in total. Of that, 10,730 pounds is usable and 336.4 pounds is unusable.

**dk-27** (pass, answered): How long does the ascent engine take from start to 90% of rated thrust?

- step 1: search("ascent engine thrust buildup to 90% rated thrust time") -> pages 386, 376, 366

> The ascent engine takes 0.310 second from engine start to 90% of rated thrust.

## Single-shot answers

**dk-01** (fail): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

> ED BATTERY A feeds through relay contact K1 and a circuit breaker to the ED 28-VDC BUS. That bus then feeds the RELAY CONTACTS block. ED BATTERY A is located in the ascent stage.

**dk-02** (fail): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

> The box is the computer control and reticle dimmer assembly (CCRD). It is mounted on the AOT guard and carries the REJECT, MARK Y and MARK X controls. It transfers the astronaut's AOT measurements to the LGC.

**dk-05** (fail): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

> The antenna with 130° of shaft (pitch) coverage is the rendezvous radar antenna in antenna orientation No. I. Its trunnion has a mechanical restriction area between 250° and 290°, and both of those positions are hardstops.

**dk-06** (fail): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

_nothing shown: empty_

**dk-11** (fail): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

> If both regulators in the same ascent helium flow path fail open, helium manifold pressure rises above the acceptable limit of 220 psia. That turns on the ASC HI REG caution light on panel 2.

**dk-18** (fail): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

> The landing gear must be deployed before descent engine firing. If it is not deployed, it would be in the path of the descent engine plume and would be damaged.

**dk-19** (fail): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

> The INST SIG SENSOR circuit breaker supplies the 28-VDC TRANS-DUCER PWR to the Descent Propulsion Section. The PROPUL PQGS and PROPUL DES He REG - VENT breakers are separate breakers in the same electrical power group.

**dk-21** (fail): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

> In the ED relay box, ED Battery A, located in the ascent stage, feeds through relay contact K1 and a circuit breaker to the ED 28-VDC bus. That bus then feeds the RELAY CONTACTS block.

**dk-22** (fail): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

> The ASC QTY caution light on panel 2 goes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating.

**dk-26** (pass): How many pounds of oxidizer in total do the descent propellant tanks hold?

> The descent propellant tanks hold 11,067 pounds of oxidizer in total.

**dk-27** (pass): How long does the ascent engine take from start to 90% of rated thrust?

> The ascent engine takes 0.310 second from start to 90% of rated thrust.

