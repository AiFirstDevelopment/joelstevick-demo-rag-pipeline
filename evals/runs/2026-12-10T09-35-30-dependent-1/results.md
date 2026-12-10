# Agentic search eval: 2026-12-10T09-35-30-dependent-1

Set: dependent (evals/agentic/dependent.jsonl). 11 cases (9 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.66 (cap $3); ledger total $8.85 of $12.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 0/9 | 2/2 | 2/11 | 2/11 | 2/11 | 1.0 | 1.0 | 0.0 | 3.9 s | $0.021 |
| agentic | 9/9 | 2/2 | 11/11 | 11/11 | 11/11 | 1.8 | 3.1 | 2.7 | 9.7 s | $0.039 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| dk-01 | follow | fail | 591 | pass | 591, 609 | 3 | 2 | 9.6 s | $0.028 |
| dk-02 | follow | fail | 67 | pass | 67, 307 | 2 | 1 | 4.2 s | $0.013 |
| dk-05 | follow | fail | 155 | pass | 39, 155 | 3 | 3 | 9.6 s | $0.037 |
| dk-06 | follow | fail (empty) |  | pass | 184, 361 | 4 | 4 | 15.9 s | $0.060 |
| dk-11 | follow | fail | 370 | pass | 370, 715 | 4 | 4 | 13.2 s | $0.052 |
| dk-18 | follow | fail | 365, 366 | pass | 366, 715 | 3 | 3 | 8.8 s | $0.036 |
| dk-19 | follow | fail | 340 | pass | 340, 461 | 6 | 6 | 21.4 s | $0.117 |
| dk-21 | follow | fail | 591 | pass | 591, 609 | 3 | 3 | 8.4 s | $0.041 |
| dk-22 | follow | fail | 370 | pass | 370, 715 | 2 | 2 | 5.9 s | $0.019 |
| dk-26 | control | pass | 365 | pass | 365 | 2 | 1 | 5.1 s | $0.013 |
| dk-27 | control | pass | 386 | pass | 386 | 2 | 1 | 4.6 s | $0.012 |

## Agentic traces

**dk-01** (pass, answered): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

- step 1: search("functional diagram FUNCTIONS landing gear deployment RCS propellant pressurization relay contacts K1") -> pages 591, 597
- step 2: search("ED battery weight each pounds ascent stage") -> pages 609, 591, 385, 386

> ED Battery A (located in the ascent stage) feeds relay contact K1. K1 then feeds a circuit breaker and the ED 28-VDC BUS, which feeds the RELAY CONTACTS block. Each ED battery weighs 3.50 pounds when filled.

**dk-02** (pass, answered): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

- step 1: search("AOT guard mounted MARK X MARK Y REJECT buttons weight") -> pages 67, 307, 311

> The box is the computer control and reticle dimmer assembly, which is mounted on the AOT guard. The REJECT, MARK Y and MARK X controls are labeled on it. It weighs 3 pounds.

**dk-05** (pass, answered): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

- step 1: search("antenna trunnion shaft coverage mechanical restriction") -> pages 155, 67, 366
- step 1: search("steerable antenna gimbal limits shaft 130° trunnion 250° 290°") -> pages 155, 361, 171, 67
- step 2: search("rendezvous radar antenna location mounted on LM descent stage or ascent stage") -> pages 39, 155, 311

> The dish is the rendezvous radar antenna. Its shaft (pitch) coverage is 130°, and its trunnion has a mechanical restriction area between the 250° and 290° hardstops. The rendezvous radar antenna assembly sits on top of the ascent stage.

**dk-06** (pass, answered): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

- step 1: search("gimbal ring four trunnion subassemblies combustion chamber throat") -> pages 361, 366, 386, 412, 348
- step 1: search("gimbal drive actuators AC power supplied from") -> pages 184, 200, 428, 361
- step 2: search("gimbal drive actuator GDA 115 volt 400 cps from DECA") -> pages 184, 39, 340, 201
- step 3: search("2.2.4.6 gimbal drive actuators motors 115-volt 400-cps power") -> pages 184, 39, 361, 200

> The frame described is the descent engine's gimbal ring, which sits at the plane of the combustion chamber throat. Two gimbal drive actuators (GDAs) tilt the engine in pitch and roll. The power supply in the Descent Engine Control Assembly (DECA) outputs 115V, 400 CPS to the GDA.

**dk-11** (pass, answered): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

- step 1: search("ascent helium regulator failure manifold pressure 220 psia caution light") -> pages 370, 376, 385
- step 1: search("ASC PRESS warning light panel 2 helium manifold relief") -> pages 370, 376
- step 2: search("caution lights color yellow panel 2 ASC HI REG") -> pages 370, 715, 200
- step 3: search("caution and warning annunciator panel 2 lights color yellow caution") -> pages 370, 715

> The ASC HI REG caution light on panel 2 comes on. Caution lights are aviation yellow, so it is yellow.

**dk-18** (pass, answered): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

- step 1: search("landing gear deployment before descent engine firing locking indicator") -> pages 366, 591, 200, 201, 609
- step 1: search("deployed to prevent damage from descent engine plume") -> pages 366, 196, 348, 370
- step 2: search("landing gear uplock downlock indication visible lock indicator struts extended") -> pages 715, 591

> The landing gear must be deployed before the descent engine fires. If it were not, it would sit in the path of the engine plume and be damaged. The gear's down-lock mechanism is made visible from outside by phosphorescent red lighting.

**dk-19** (pass, answered): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

- step 1: search("TRANS-DUCER PWR switch descent propulsion") -> pages 340, 597, 609, 366
- step 1: search("PQGS DES He REG VENT switches panel") -> pages 201, 340, 200, 376
- step 2: search("INST SIG SENSOR circuit breaker panel location") -> pages 461, 340, 428, 200
- step 3: search("panel 16 location circuit breakers cabin") -> pages 405, 461, 439, 428
- step 4: search("circuit breakers panels 11 and 16 mounted LMP side of cabin") -> pages 405, 461, 511, 200, 439
- step 5: search("panel 16 right side console LM pilot circuit breaker panel") -> pages 461, 340, 376, 200

> The part that sends TRANS-DUCER PWR into the descent propulsion section is a circuit breaker, not a switch. It is the INST SIG SENSOR breaker, and it supplies 28-VDC TRANS-DUCER PWR to the Descent Propulsion Section. The PQGS and DES He REG - VENT items beside it are also circuit breakers. The INST: SIG SENSOR circuit breaker is on panel 16.

**dk-21** (pass, answered): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

- step 1: search("MASTER ARM switch relay box K1 contact RELAY CONTACTS") -> pages 591, 597, 439
- step 1: search("MASTER ARM relay K1 unloaded voltage") -> pages 591, 597, 200
- step 2: search("ED battery 36 volts unloaded voltage explosive devices battery") -> pages 609, 591, 597

> Relay contact K1 is fed by ED BATTERY A, which is located in the ascent stage. The battery feeds through K1 and a circuit breaker to the ED 28-VDC BUS, and that bus feeds the RELAY CONTACTS block. The ED batteries (systems A and B) are listed at 37.1 volts dc open-circuit voltage.

**dk-22** (pass, answered): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

- step 1: search("ascent propellant low level light 10 seconds engine operation panel 2") -> pages 370, 376, 591, 597
- step 1: search("caution warning indicator brightness dimming annunciator lights panel 2") -> pages 715, 370

> The ASC QTY caution light on panel 2 goes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating. Caution lights have continuous brightness adjustment from 1.5±0.5 foot-lamberts.

**dk-26** (pass, answered): How many pounds of oxidizer in total do the descent propellant tanks hold?

- step 1: search("descent propellant tanks oxidizer total pounds") -> pages 365, 386, 417

> The descent propellant tanks hold 11,067 pounds of oxidizer in total. Of that, 10,730 pounds is usable, and 336.4 pounds is unusable.

**dk-27** (pass, answered): How long does the ascent engine take from start to 90% of rated thrust?

- step 1: search("ascent engine thrust buildup to 90% of rated thrust time") -> pages 386, 376, 366

> The ascent engine takes 0.310 second from engine start to reach 90% of rated thrust.

## Single-shot answers

**dk-01** (fail): In the functional diagram whose FUNCTIONS block lists landing gear deployment and RCS propellant pressurization, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and how heavy is each such unit?

> ED BATTERY A, located in the ascent stage, feeds relay contact K1. From K1 the power goes through a circuit breaker to the ED 28-VDC BUS, which feeds the RELAY CONTACTS block.

**dk-02** (fail): Which box, mounted on the AOT guard, carries the MARK X, MARK Y and REJECT buttons that pass an astronaut's sightings to the LGC, and how heavy is it?

> The box is the computer control and reticle dimmer assembly (CCRD), which is mounted on the AOT guard. It carries the REJECT, MARK Y and MARK X controls, along with a reticle light intensity adjust control. The CCRD transfers the astronaut's AOT measurements to the LGC.

**dk-05** (fail): Whose dish has shaft (pitch) coverage of 130° and a mechanical restriction area between 250° and 290° on its trunnion, and where on the spacecraft does it sit?

> The dish is the rendezvous radar antenna in antenna orientation No. I, which has shaft (pitch) coverage of 130°. Its trunnion has a mechanical restriction area between 250° and 290°, with hardstops at both ends. The figure shows the antenna at the origin of the LM axes.

**dk-06** (fail): A rectangular beam frame with four trunnion subassemblies sits at the plane of the combustion chamber throat; the two units that swing it get their alternating current from which box, at what voltage and frequency?

_nothing shown: empty_

**dk-11** (fail): If both regulators in one ascent helium flow path fail open and the manifold climbs past 220 psia, which panel 2 alert comes on, and what hue is it?

> The ASC HI REG caution light on panel 2 goes on. This happens when both regulators in the same flow path fail open and the helium manifold pressure rises above the acceptable limit of 220 psia.

**dk-18** (fail): Before descent engine firing, what must be deployed so it is not damaged by the engine plume, and how is its locking mechanism made visible from outside?

> The landing gear must be deployed before descent engine firing. If it is not deployed, it would be in the path of the descent engine plume and would be damaged.

**dk-19** (fail): Which switch sends TRANS-DUCER PWR into the descent propulsion section beside the PQGS and DES He REG - VENT ones, and where in the cabin is it mounted?

> The INST (SIG SENSOR) circuit breaker supplies 28-VDC TRANS-DUCER PWR to the Descent Propulsion Section. It is a separate breaker group from the PROPUL group, which holds the PQGS and DES He REG - VENT breakers.

**dk-21** (fail): In the relay box energized through the MASTER ARM switch, what feeds relay contact K1 ahead of the RELAY CONTACTS block, and what is its unloaded voltage?

> ED BATTERY A, located in the ascent stage, feeds relay contact K1. From there the power goes through a circuit breaker to the ED 28-VDC BUS, which feeds the RELAY CONTACTS block.

**dk-22** (fail): Which panel 2 indication goes on when either ascent propellant tank holds only enough for 10 seconds of engine operation, and how dim can that kind of indication be turned down?

> The ASC QTY caution light on panel 2 goes on when the remaining propellant in either ascent tank is enough for only 10 seconds of engine operation. It is inhibited when the ascent engine is not operating.

**dk-26** (pass): How many pounds of oxidizer in total do the descent propellant tanks hold?

> The descent propellant tanks hold 11,067 pounds of oxidizer in total.

**dk-27** (pass): How long does the ascent engine take from start to 90% of rated thrust?

> The ascent engine takes 0.310 second from start to 90% of rated thrust.

