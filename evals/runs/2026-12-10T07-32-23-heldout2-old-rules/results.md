# Agentic search eval: 2026-12-10T07-32-23-heldout2-old-rules

Set: heldout2 (evals/agentic/heldout2.jsonl). 15 cases (13 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.64 (cap $3); ledger total $8.19 of $10.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 11/13 | 2/2 | 13/15 | 13/15 | 13/15 | 2.0 | 1.0 | 0.0 | 3.1 s | $0.019 |
| agentic | 11/13 | 2/2 | 13/15 | 13/15 | 13/15 | 1.7 | 2.2 | 2.2 | 7.6 s | $0.023 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| h2-01 | follow | pass | 591, 597, 609 | fail (ungrounded) |  | 2 | 2 | 6.4 s | $0.021 |
| h2-02 | follow | pass | 417, 591 | pass | 417, 591 | 3 | 3 | 9.5 s | $0.039 |
| h2-03 | follow | pass | 67, 307 | pass | 67, 307 | 2 | 2 | 10.2 s | $0.019 |
| h2-04 | follow | pass | 184, 366 | pass | 184, 361 | 2 | 2 | 7.9 s | $0.021 |
| h2-05 | follow | pass | 196, 365, 366 | pass | 196, 366 | 2 | 2 | 7.2 s | $0.019 |
| h2-06 | follow | pass | 365, 366, 591 | pass | 366, 591 | 2 | 2 | 7.2 s | $0.021 |
| h2-07 | follow | pass | 103, 138 | pass | 103, 138 | 3 | 3 | 12.1 s | $0.040 |
| h2-08 | follow | pass | 340, 461 | pass | 340, 461 | 2 | 2 | 6.2 s | $0.021 |
| h2-09 | compare | pass | 365, 366, 386 | pass | 366, 386 | 2 | 2 | 5.9 s | $0.017 |
| h2-10 | compare | fail (ungrounded) |  | pass | 365, 385, 417 | 3 | 4 | 9.7 s | $0.041 |
| h2-11 | compare | pass | 365, 385, 386 | pass | 365, 386 | 2 | 2 | 5.4 s | $0.019 |
| h2-12 | combine | fail (ungrounded) | 171 | fail (ungrounded) | 171 | 2 | 2 | 5.5 s | $0.021 |
| h2-13 | combine | pass | 348, 366 | pass | 348, 366 | 2 | 2 | 8.6 s | $0.018 |
| h2-14 | control | pass | 715 | pass | 715 | 2 | 2 | 7.4 s | $0.018 |
| h2-15 | control | pass | 196 | pass | 196 | 2 | 1 | 4.5 s | $0.014 |

## Agentic traces

**h2-01** (fail, answered): The explosive valve that lets ambient helium into the descent propellant tanks is fired through a relay in the ED relay box, which switches power from a battery in the ascent stage. Which relay is it, and how much does each of those batteries weigh, filled?

- step 1: search("ambient helium explosive valve descent propellant tanks ED relay box relay") -> pages 597, 591
- step 1: search("ascent stage battery weight filled") -> pages 609, 511, 385, 591

_nothing shown: ungrounded_

**h2-02** (pass, answered): In the explosive devices subsystem, relay K7 fires one pressurization function. How much oxidizer, at minimum, is available in each system of the subsystem that function pressurizes?

- step 1: search("explosive devices subsystem relay K7 pressurization") -> pages 591, 597
- step 1: search("minimum oxidizer available each system") -> pages 417, 405, 370
- step 2: search("RCS propellant pressurization squib valves ED relay K7 fires") -> pages 591, 597

> Relay K7 is energized by the RCS FIRE/SAFE switch, which is labeled RCS PROPELLANT PRESSURIZATION. The function therefore pressurizes the reaction control subsystem. Each of its systems has at least 194.1 pounds of oxidizer available.

**h2-03** (pass, answered): At what middle gimbal angle does the guidance computer declare the inertial reference lost, and what is the diameter of the unit whose gimbals those are?

- step 1: search("middle gimbal angle gimbal lock inertial reference lost computer") -> pages 67, 91, 307
- step 1: search("IMU diameter inertial measurement unit gimbals") -> pages 307, 67, 319, 91

> The computer declares the inertial reference lost when the magnitude of the middle gimbal angle increases to +85°. At that point the LGC turns on the NO ATT light on the DSKY. The gimbals belong to the inertial measurement unit, which is 12.5 inches in diameter.

**h2-04** (pass, answered): Besides the DECA's own internal circuits, the DECA's power supply passes 115-volt, 400-cps power to one other assembly. Which assembly is it, and how far can it tilt the descent engine for trim?

- step 1: search("DECA power supply 115 volt 400 cps gimbal drive actuators") -> pages 184, 201, 200, 340
- step 1: search("descent engine gimbal trim range degrees") -> pages 361, 340, 366, 200

> The assembly is the gimbal drive actuators (GDA). The DECA's power supply sends 115V, 400 CPS to the GDA in addition to its DC power to the DECA's internal circuits. The GDAs tilt the descent engine along the pitch and roll axes. The gimbal ring permits up to +6° or -6° of roll and pitch trim control of the engine.

**h2-05** (pass, answered): Before a descent engine start, certain RCS thrusters must be fired to settle the propellants. Along which axis do they thrust, and which four thrusters have their secondary solenoids energized when the crew commands that thrust with the pushbutton?

- step 1: search("ullage RCS thrusters fire before descent engine start +X translation") -> pages 366, 196, 591, 597
- step 1: search("X-axis translation pushbutton secondary solenoids energized four thrusters") -> pages 196, 184, 405, 180

> They thrust along the +X axis. The four thrusters are the downward-firing ones: B1D, A2D, B3D and A4D. Their secondary solenoids are energized for as long as the +X TRANSL pushbutton is pressed.

**h2-06** (pass, answered): One operating restriction of the descent engine requires a piece of equipment to be deployed before the engine fires. Which relays in the ED relay box fire that deployment?

- step 1: search("descent engine restriction deployed before firing ED relay box relays") -> pages 366, 591, 597
- step 1: search("landing gear deployment relays ED relay box") -> pages 591, 597

> The landing gear must be deployed before the descent engine fires, because otherwise the gear would be in the path of the engine plume and be damaged. In the ED relay box, the landing gear deployment line energizes relays K8 and K8A.

**h2-07** (pass, answered): The abort sensor assembly sends its angular and velocity increments to another assembly of the abort guidance section. Which assembly is that, and at what DEDA address does it keep the cant angle of the ascent thrust vector in the yaw plane?

- step 1: search("abort sensor assembly AEA angular velocity increments") -> pages 103, 138
- step 1: search("DEDA address cant angle ascent thrust vector yaw plane") -> pages 138, 184, 196
- step 2: search("abort electronics assembly AEA") -> pages 103, 428, 461

> The abort sensor assembly sends its angular increments (Δ∫P, Δ∫Q, Δ∫R) and velocity increments (ΔVX, ΔVY, ΔVZ) to the AEA. The handbook passages I found use only the abbreviation "AEA" and don't spell out its name. The AEA computer holds the cant angle (in radians) of the thrust vector in the yaw plane as constant 4K8, at DEDA address 602. A positive sign means the thrust vector is canted from the +X-body-axis toward the +Y-body-axis.

**h2-08** (pass, answered): Which circuit breaker supplies 28-VDC transducer power to the descent propulsion section, and how many fuses does each of the assemblies that breaker feeds contain?

- step 1: search("circuit breaker 28 VDC transducer power descent propulsion") -> pages 340, 439, 376, 461
- step 1: search("DPS transducer power circuit breaker fuses assembly") -> pages 461, 340, 439

> The INST: SIG SENSOR circuit breaker supplies the 28-VDC transducer power to the descent propulsion section. Closing it powers the two sensor power fuse assemblies directly from the LM Pilot's 28-volt dc bus. Each of those assemblies has a positive d-c bus, a negative return bus, and 40 fuses.

**h2-09** (pass, answered): How much does the descent engine assembly weigh compared with the ascent engine assembly?

- step 1: search("descent engine assembly weight") -> pages 366, 386, 307, 200
- step 1: search("ascent engine assembly weight") -> pages 366, 386, 307, 376, 385

> The descent engine assembly weighs about 360 pounds. The ascent engine assembly has an approximate maximum weight of 180 pounds.

**h2-10** (pass, answered): Compare the minimum reseat pressures of the relief valves in the descent propulsion helium pressurization, the ascent propulsion helium pressurization and the RCS helium pressurization.

- step 1: search("descent propulsion helium relief valve reseat pressure") -> pages 365, 385, 417, 376
- step 1: search("ascent propulsion helium relief valve reseat pressure") -> pages 385, 376, 370, 365
- step 1: search("RCS helium relief valve reseat pressure") -> pages 417, 385, 365, 412
- step 2: read_page(365) -> pages 365

> The minimum reseat pressure is lowest for the RCS and highest for the descent system.
> - Descent propulsion helium pressurization: 254 psi (minimum).
> - Ascent propulsion helium pressurization: 225 psia (minimum).
> - RCS helium pressurization: 212 psia minimum.

**h2-11** (pass, answered): What is the capacity of each descent propellant tank compared with each ascent propellant tank?

- step 1: search("descent propellant tank capacity") -> pages 365, 386, 417
- step 1: search("ascent propellant tank capacity") -> pages 386, 365, 417, 385, 376

> Each descent propellant tank holds 62.8 cubic feet. Each ascent propellant tank holds 36 cubic feet.

**h2-12** (fail, answered): With the landing antenna switch in AUTO, at about what altitude above the lunar surface is the landing radar antenna moved to its hover position, and what is the landing radar's altitude capability?

- step 1: search("landing radar antenna hover position altitude AUTO") -> pages 171, 155
- step 1: search("landing radar altitude capability") -> pages 311, 171

> With the LDG ANT switch in AUTO, the LGC commands the landing radar antenna to position No. 2 (hover) when the LM pitch shows it is ready for the high-gate pitch-up maneuver. During that maneuver the antenna tilts to position No. 2 at approximately 8,000 to 9,000 feet above the lunar surface.

**h2-13** (pass, answered): How far ahead of the fuel does the oxidizer reach the descent engine's injector, and at what oxidizer-to-fuel ratio does the descent engine inject its propellants?

- step 1: search("descent engine oxidizer lead fuel injector") -> pages 348, 361
- step 1: search("descent engine oxidizer-to-fuel ratio injector") -> pages 366, 386, 376, 348

> The oxidizer reaches the descent engine's injector 40 to 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to produce this lead. The descent engine injects its propellants at an oxidizer-to-fuel ratio of 1.6 to 1.

**h2-14** (pass, answered): How bright is the LM's tracking light?

- step 1: search("tracking light brightness") -> pages 715
- step 1: search("flashing tracking light candlepower visible range") -> pages 715

> The LM's tracking light is rated at 9,000 effective beam candlepower. It is a white gaseous-discharge light, and its brightness is fixed, so it can't be adjusted.

**h2-15** (pass, answered): When the PGNS is in control in the pulse mode, at what maximum rate can minimum impulses be commanded?

- step 1: search("PGNS pulse mode minimum impulse maximum rate") -> pages 196, 405, 39, 184

> When the PGNS is in control in the pulse mode, minimum impulses can be commanded at a maximum rate of approximately five per second. In this mode, the LGC commands one minimum impulse burn for each ACA movement beyond 2.5° of the detent position. The ACA must be returned momentarily to the detent position between impulse commands.

## Single-shot answers

**h2-01** (pass): The explosive valve that lets ambient helium into the descent propellant tanks is fired through a relay in the ED relay box, which switches power from a battery in the ascent stage. Which relay is it, and how much does each of those batteries weigh, filled?

> The ambient helium isolation valve is fired through relay K14 in the ED relay box. Each ED battery weighs 3.50 pounds filled.

**h2-02** (pass): In the explosive devices subsystem, relay K7 fires one pressurization function. How much oxidizer, at minimum, is available in each system of the subsystem that function pressurizes?

> Relay K7 is energized by the RCS FIRE/SAFE switch, which is labeled RCS propellant pressurization. The subsystem that function pressurizes is therefore the Reaction Control Subsystem. Each of its systems has at least 194.1 pounds of available oxidizer.

**h2-03** (pass): At what middle gimbal angle does the guidance computer declare the inertial reference lost, and what is the diameter of the unit whose gimbals those are?

> The guidance computer declares the inertial reference lost when the middle gimbal angle reaches +85°, at which point it turns on the NO ATT light on the DSKY. The gimbals belong to the inertial measurement unit, which has a diameter of 12.5 inches.

**h2-04** (pass): Besides the DECA's own internal circuits, the DECA's power supply passes 115-volt, 400-cps power to one other assembly. Which assembly is it, and how far can it tilt the descent engine for trim?

> The DECA's power supply passes 115-volt, 400-cps power to the gimbal drive actuators (GDA). The descent engine can be gimbaled +6° or -6° for trim control along the Y-axis and Z-axis.

**h2-05** (pass): Before a descent engine start, certain RCS thrusters must be fired to settle the propellants. Along which axis do they thrust, and which four thrusters have their secondary solenoids energized when the crew commands that thrust with the pushbutton?

> The thrusters are fired along the +X axis to settle the propellants. When the +X TRANSL pushbutton is pressed, the secondary solenoids of the four downward-firing thrusters (B1D, A2D, B3D, A4D) are energized for as long as the button is held.

**h2-06** (pass): One operating restriction of the descent engine requires a piece of equipment to be deployed before the engine fires. Which relays in the ED relay box fire that deployment?

> The restriction is that the landing gear must be deployed before the descent engine fires. In the ED relay box, the landing gear deployment line from the LDG GEAR DEPLOY switch energizes relays K8 and K8A.

**h2-07** (pass): The abort sensor assembly sends its angular and velocity increments to another assembly of the abort guidance section. Which assembly is that, and at what DEDA address does it keep the cant angle of the ascent thrust vector in the yaw plane?

> The abort sensor assembly sends its angular and velocity increments to the abort electronics assembly (AEA). The AEA computer keeps the cant angle of the thrust vector in the yaw plane in constant 4K8, at DEDA address 602.

**h2-08** (pass): Which circuit breaker supplies 28-VDC transducer power to the descent propulsion section, and how many fuses does each of the assemblies that breaker feeds contain?

> The INST: SIG SENSOR circuit breaker supplies 28-VDC transducer power to the Descent Propulsion Section. That breaker feeds the sensor power fuse assemblies, which supply excitation to ECS, RCS, and MPS transducers. Each of those assemblies has 40 fuses.

**h2-09** (pass): How much does the descent engine assembly weigh compared with the ascent engine assembly?

> The descent engine assembly weighs approximately 360 pounds. The ascent engine assembly has an approximate maximum weight of 180 pounds.

**h2-10** (fail): Compare the minimum reseat pressures of the relief valves in the descent propulsion helium pressurization, the ascent propulsion helium pressurization and the RCS helium pressurization.

_nothing shown: ungrounded_

**h2-11** (pass): What is the capacity of each descent propellant tank compared with each ascent propellant tank?

> Each descent propellant tank holds 62.8 cubic feet. Each ascent propellant tank holds 36 cubic feet.

**h2-12** (fail): With the landing antenna switch in AUTO, at about what altitude above the lunar surface is the landing radar antenna moved to its hover position, and what is the landing radar's altitude capability?

> With the LDG ANT switch in AUTO, the LGC tilts the landing radar antenna to position No. 2 (hover) at approximately 8,000 to 9,000 feet above the lunar surface, during the high-gate pitch-up maneuver.

**h2-13** (pass): How far ahead of the fuel does the oxidizer reach the descent engine's injector, and at what oxidizer-to-fuel ratio does the descent engine inject its propellants?

> The oxidizer reaches the descent engine's injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to produce this lead. The descent engine's propellant injection ratio, oxidizer to fuel, is 1.6 to 1.

**h2-14** (pass): How bright is the LM's tracking light?

> The LM's tracking light is a white gaseous-discharge light rated at 9,000 effective beam candlepower. Its brightness is fixed, so it cannot be adjusted.

**h2-15** (pass): When the PGNS is in control in the pulse mode, at what maximum rate can minimum impulses be commanded?

> The maximum rate at which minimum impulses can be commanded is approximately five per second. This applies to the pulse mode when the PGNS is in control and operating in the attitude hold mode.

