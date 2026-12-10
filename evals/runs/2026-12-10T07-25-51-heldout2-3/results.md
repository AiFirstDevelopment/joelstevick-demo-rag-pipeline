# Agentic search eval: 2026-12-10T07-25-51-heldout2-3

Set: heldout2 (evals/agentic/heldout2.jsonl). 15 cases (13 needing two or more pages, 2 single-page controls), each asked single-shot and agentic. Spend $0.59 (cap $3); ledger total $6.84 of $10.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (one of its match terms as a whole term) and, for every fact, a shown sentence stating it that cites its page. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 12/13 | 2/2 | 14/15 | 14/15 | 14/15 | 2.3 | 1.0 | 0.0 | 3.1 s | $0.019 |
| agentic | 12/13 | 2/2 | 14/15 | 14/15 | 14/15 | 1.9 | 2.1 | 2.1 | 6.8 s | $0.020 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| h2-01 | follow | pass | 591, 597, 609 | pass | 591, 597, 609 | 2 | 2 | 7.7 s | $0.021 |
| h2-02 | follow | pass | 417, 591 | pass | 417, 591 | 2 | 2 | 6.5 s | $0.020 |
| h2-03 | follow | pass | 67, 307 | pass | 67, 307 | 2 | 2 | 6.2 s | $0.019 |
| h2-04 | follow | pass | 184, 366 | pass | 184, 361 | 2 | 2 | 6.1 s | $0.021 |
| h2-05 | follow | pass | 196, 365, 366 | pass | 196, 366 | 2 | 2 | 12.8 s | $0.018 |
| h2-06 | follow | pass | 365, 366, 591 | pass | 366, 591 | 2 | 2 | 6.1 s | $0.020 |
| h2-07 | follow | pass | 39, 103, 138 | pass | 103, 138 | 2 | 2 | 5.8 s | $0.021 |
| h2-08 | follow | pass | 340, 461 | pass | 340, 461 | 2 | 2 | 6.4 s | $0.020 |
| h2-09 | compare | pass | 365, 366, 386 | pass | 366, 386 | 2 | 2 | 4.8 s | $0.017 |
| h2-10 | compare | pass | 365, 385, 386, 417 | pass | 365, 385, 417 | 3 | 4 | 7.8 s | $0.041 |
| h2-11 | compare | pass | 365, 385, 386 | pass | 365, 386 | 2 | 2 | 6.5 s | $0.019 |
| h2-12 | combine | fail (ungrounded) | 171 | fail (ungrounded) | 171 | 2 | 2 | 5.5 s | $0.020 |
| h2-13 | combine | pass | 348, 366 | pass | 348, 366 | 2 | 2 | 6.6 s | $0.017 |
| h2-14 | control | pass | 715 | pass | 715 | 2 | 2 | 7.4 s | $0.018 |
| h2-15 | control | pass | 196 | pass | 196 | 2 | 1 | 5.1 s | $0.013 |

## Agentic traces

**h2-01** (pass, answered): The explosive valve that lets ambient helium into the descent propellant tanks is fired through a relay in the ED relay box, which switches power from a battery in the ascent stage. Which relay is it, and how much does each of those batteries weigh, filled?

- step 1: search("ED relay box relay fires ambient helium explosive valve descent tanks") -> pages 597, 591
- step 1: search("ascent stage battery weight filled ED battery") -> pages 609, 591, 511

> The relay is K14. It routes power to the ambient helium isolation valve. Each ED battery weighs 3.50 pounds filled.
> - The ED relay box takes its power from ED Battery A, which is located in the ascent stage.
> - That power reaches K14 through the ED 28-VDC bus, which is connected to the battery through relay contact K1.
> - The DES START FIRE/SAFE switch, labeled for descent propellant prepressurization (ambient helium), energizes K14.

**h2-02** (pass, answered): In the explosive devices subsystem, relay K7 fires one pressurization function. How much oxidizer, at minimum, is available in each system of the subsystem that function pressurizes?

- step 1: search("explosive devices subsystem relay K7") -> pages 591, 597, 201, 200
- step 1: search("minimum oxidizer available each system") -> pages 417, 405, 370

> Relay K7 is energized by the RCS FIRE/SAFE switch, which is labeled RCS PROPELLANT PRESSURIZATION. The function therefore pressurizes the Reaction Control Subsystem. Each of its systems has at least 194.1 pounds of available oxidizer.

**h2-03** (pass, answered): At what middle gimbal angle does the guidance computer declare the inertial reference lost, and what is the diameter of the unit whose gimbals those are?

- step 1: search("middle gimbal angle gimbal lock inertial reference lost computer") -> pages 67, 91, 319
- step 1: search("inertial measurement unit IMU diameter") -> pages 307, 39, 67

> The LGC treats the inertial reference as lost when the magnitude of the middle gimbal angle reaches 85°. At that point it turns on the NO ATT light on the DSKY. The unit whose gimbals those are is the inertial measurement unit, which is 12.5 inches in diameter.

**h2-04** (pass, answered): Besides the DECA's own internal circuits, the DECA's power supply passes 115-volt, 400-cps power to one other assembly. Which assembly is it, and how far can it tilt the descent engine for trim?

- step 1: search("DECA power supply 115 volt 400 cps") -> pages 184, 428, 439
- step 1: search("gimbal drive actuator trim descent engine degrees") -> pages 361, 340, 366, 201

> The DECA's power supply passes 115-volt, 400-cps power to the GDA, the gimbal drive actuator assembly. The gimbal ring permits up to +6° or -6° of roll and pitch trim control of the engine.

**h2-05** (pass, answered): Before a descent engine start, certain RCS thrusters must be fired to settle the propellants. Along which axis do they thrust, and which four thrusters have their secondary solenoids energized when the crew commands that thrust with the pushbutton?

- step 1: search("ullage RCS thrusters before DPS start, +X translation, secondary solenoids energized pushbutton") -> pages 196, 366, 180, 405
- step 1: search("TTCA / X-axis translation pushbutton four thrusters secondary coils") -> pages 196, 180, 405

> The RCS thrusters that settle the propellants thrust along the +X axis. When the +X TRANSL pushbutton is pressed, the secondary solenoids of four downward-firing thrusters are energized: B1D, A2D, B3D and A4D. They stay energized as long as the pushbutton is pressed.

**h2-06** (pass, answered): One operating restriction of the descent engine requires a piece of equipment to be deployed before the engine fires. Which relays in the ED relay box fire that deployment?

- step 1: search("descent engine restriction deployed before firing") -> pages 366, 591, 597, 200, 184
- step 1: search("ED relay box relays fire deployment") -> pages 591, 597

> The landing gear must be deployed before the descent engine fires. If it isn't, the gear would be in the path of the descent engine plume and would be damaged. The landing gear deployment line energizes relays K8 and K8A in the ED relay box.

**h2-07** (pass, answered): The abort sensor assembly sends its angular and velocity increments to another assembly of the abort guidance section. Which assembly is that, and at what DEDA address does it keep the cant angle of the ascent thrust vector in the yaw plane?

- step 1: search("abort sensor assembly sends angular and velocity increments to abort electronics assembly") -> pages 103, 196, 428
- step 1: search("DEDA address cant angle ascent thrust vector yaw plane") -> pages 138, 184, 196

> The abort sensor assembly sends its angular and velocity increments to the AEA. The AEA keeps the cant angle of the thrust vector in the yaw plane in constant 4K8, at DEDA address 602.

**h2-08** (pass, answered): Which circuit breaker supplies 28-VDC transducer power to the descent propulsion section, and how many fuses does each of the assemblies that breaker feeds contain?

- step 1: search("circuit breaker 28 VDC transducer power descent propulsion section") -> pages 340, 461, 597
- step 1: search("DPS transducer power circuit breaker feeds assemblies fuses") -> pages 340, 461, 439

> The INST: SIG SENSOR circuit breaker supplies 28-VDC transducer power to the descent propulsion section. Closing it powers the two sensor power fuse assemblies directly from the LM Pilot's 28-volt dc bus. Each of those assemblies has 40 fuses.

**h2-09** (pass, answered): How much does the descent engine assembly weigh compared with the ascent engine assembly?

- step 1: search("descent engine assembly weight") -> pages 366, 386, 307, 200
- step 1: search("ascent engine assembly weight") -> pages 366, 386, 307, 376, 385

> The descent engine assembly is about 360 pounds. The ascent engine assembly is listed at an approximate maximum of 180 pounds.

**h2-10** (pass, answered): Compare the minimum reseat pressures of the relief valves in the descent propulsion helium pressurization, the ascent propulsion helium pressurization and the RCS helium pressurization.

- step 1: search("descent propulsion helium relief valve reseat pressure") -> pages 365, 385, 417, 376
- step 1: search("ascent propulsion helium relief valve reseat pressure") -> pages 385, 376, 370
- step 1: search("RCS helium relief valve reseat pressure") -> pages 417, 385, 365, 412
- step 2: read_page(365) -> pages 365

> The minimum reseat pressures are highest in the descent system, lower in the ascent system, and lowest in the RCS.
> - Descent propulsion helium pressurization: 254 psi (minimum).
> - Ascent propulsion helium pressurization: 225 psia (minimum).
> - RCS helium pressurization: 212 psia minimum.

**h2-11** (pass, answered): What is the capacity of each descent propellant tank compared with each ascent propellant tank?

- step 1: search("descent propellant tank capacity") -> pages 365, 386, 417
- step 1: search("ascent propellant tank capacity") -> pages 386, 365, 417, 385, 376

> - Each descent propellant tank has a capacity of 62.8 cubic feet.
> - Each ascent propellant tank has a capacity of 36 cubic feet.

**h2-12** (fail, answered): With the landing antenna switch in AUTO, at about what altitude above the lunar surface is the landing radar antenna moved to its hover position, and what is the landing radar's altitude capability?

- step 1: search("landing radar antenna hover position altitude AUTO") -> pages 171, 39
- step 1: search("landing radar altitude capability") -> pages 311, 171

> With the LDG ANT switch in AUTO, the LGC commands the LR antenna to position No. 2 (hover) when the LM is ready to execute the high-gate pitch-up maneuver. During that maneuver the antenna is tilted to position No. 2 at approximately 8,000 to 9,000 feet above the lunar surface.

**h2-13** (pass, answered): How far ahead of the fuel does the oxidizer reach the descent engine's injector, and at what oxidizer-to-fuel ratio does the descent engine inject its propellants?

- step 1: search("descent engine oxidizer lead fuel injector") -> pages 348, 361
- step 1: search("descent engine oxidizer-to-fuel ratio injector") -> pages 366, 386, 376, 348

> The oxidizer reaches the descent engine's injector 40 to 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to produce this lead. The descent engine injects its propellants at an oxidizer-to-fuel ratio of 1.6 to 1.

**h2-14** (pass, answered): How bright is the LM's tracking light?

- step 1: search("tracking light brightness") -> pages 715
- step 1: search("flashing tracking light candlepower visible range") -> pages 715, 319

> The LM's tracking light is a white gaseous-discharge light. Its brightness at rated capacity is 9,000 effective beam candlepower. The brightness adjustment is fixed.

**h2-15** (pass, answered): When the PGNS is in control in the pulse mode, at what maximum rate can minimum impulses be commanded?

- step 1: search("PGNS pulse mode minimum impulses maximum rate") -> pages 196, 184, 405

> Minimum impulses can be commanded at a maximum rate of approximately five per second. In the PGNS pulse mode, the LGC commands one minimum impulse burn for each ACA movement beyond 2.5° of the detent position. The ACA must be returned momentarily to detent between impulse commands.

## Single-shot answers

**h2-01** (pass): The explosive valve that lets ambient helium into the descent propellant tanks is fired through a relay in the ED relay box, which switches power from a battery in the ascent stage. Which relay is it, and how much does each of those batteries weigh, filled?

> The relay is K14, which routes power to the ambient helium isolation valve. Each battery weighs 3.50 pounds, filled.

**h2-02** (pass): In the explosive devices subsystem, relay K7 fires one pressurization function. How much oxidizer, at minimum, is available in each system of the subsystem that function pressurizes?

> The diagram shows relay K7 energized by the RCS FIRE/SAFE switch, which is labeled RCS propellant pressurization. That function pressurizes the Reaction Control Subsystem. Each RCS system has at least 194.1 pounds of available oxidizer.

**h2-03** (pass): At what middle gimbal angle does the guidance computer declare the inertial reference lost, and what is the diameter of the unit whose gimbals those are?

> Both claims are wrapped as a list without an introduction, so let me restate in the required form: The LGC turns on the NO ATT light, indicating the inertial reference is lost, when the middle gimbal angle increases to +85°. The inertial measurement unit has a diameter of 12.5 inches.
> - The LGC declares the inertial reference lost when the middle gimbal angle reaches +85°, turning on the NO ATT light.
> - The inertial measurement unit, which holds those gimbals, has a diameter of 12.5 inches.

**h2-04** (pass): Besides the DECA's own internal circuits, the DECA's power supply passes 115-volt, 400-cps power to one other assembly. Which assembly is it, and how far can it tilt the descent engine for trim?

> The DECA's power supply passes 115V, 400 CPS power to the gimbal drive actuators (GDA). The engine-gimbaling capability is +6° or -6° for trim control along the Y-axis and Z-axis.

**h2-05** (pass): Before a descent engine start, certain RCS thrusters must be fired to settle the propellants. Along which axis do they thrust, and which four thrusters have their secondary solenoids energized when the crew commands that thrust with the pushbutton?

> - Before a descent engine start, the RCS +X-axis thrusters must be fired to settle the propellants.
> - RCS thrust along the +X axis is available when the +X TRANSL pushbutton is pressed.
> - The secondary solenoids of the four downward-firing thrusters (B1D, A2D, B3D, A4D) are energized as long as the +X TRANSL pushbutton is pressed.

**h2-06** (pass): One operating restriction of the descent engine requires a piece of equipment to be deployed before the engine fires. Which relays in the ED relay box fire that deployment?

> The restriction is that the landing gear must be deployed before the descent engine fires. In the ED relay box, the landing gear deployment line energizes relays K8 and K8A.

**h2-07** (pass): The abort sensor assembly sends its angular and velocity increments to another assembly of the abort guidance section. Which assembly is that, and at what DEDA address does it keep the cant angle of the ascent thrust vector in the yaw plane?

> - The abort sensor assembly sends its angular increments and velocity increments to the AEA, the abort electronics assembly.
> - The AEA keeps the cant angle of the thrust vector in the yaw plane in constant 4K8, at DEDA address 602.

**h2-08** (pass): Which circuit breaker supplies 28-VDC transducer power to the descent propulsion section, and how many fuses does each of the assemblies that breaker feeds contain?

> The INST: SIG SENSOR circuit breaker supplies 28-VDC transducer power to the Descent Propulsion Section. That breaker feeds the sensor power fuse assemblies. Each of those assemblies comprises a positive d-c bus, a negative return bus, and 40 fuses.

**h2-09** (pass): How much does the descent engine assembly weigh compared with the ascent engine assembly?

> - The descent engine assembly weighs approximately 360 pounds.
> - The ascent engine assembly has an approximate maximum weight of 180 pounds.

**h2-10** (pass): Compare the minimum reseat pressures of the relief valves in the descent propulsion helium pressurization, the ascent propulsion helium pressurization and the RCS helium pressurization.

> The minimum reseat pressures are:
> - Descent propulsion helium pressurization relief valve: 254 psi
> - Ascent propulsion helium pressurization relief valve: 225 psia
> - RCS helium pressurization relief valve: 212 psia minimum

**h2-11** (pass): What is the capacity of each descent propellant tank compared with each ascent propellant tank?

> Each descent propellant tank has a capacity of 62.8 cubic feet. Each ascent propellant tank has a capacity of 36 cubic feet.

**h2-12** (fail): With the landing antenna switch in AUTO, at about what altitude above the lunar surface is the landing radar antenna moved to its hover position, and what is the landing radar's altitude capability?

> - With the LDG ANT switch in AUTO, the LR antenna is tilted to position No. 2 at approximately 8,000 to 9,000 feet above the lunar surface.

**h2-13** (pass): How far ahead of the fuel does the oxidizer reach the descent engine's injector, and at what oxidizer-to-fuel ratio does the descent engine inject its propellants?

> - The oxidizer reaches the injector between 40 and 50 milliseconds before the fuel.
> - The descent engine's propellant injection ratio (oxidizer to fuel) is 1.6 to 1.

**h2-14** (pass): How bright is the LM's tracking light?

> The tracking light's brightness is 9,000 effective beam candlepower. Its light is white, it works by gaseous discharge, and its brightness is fixed.

**h2-15** (pass): When the PGNS is in control in the pulse mode, at what maximum rate can minimum impulses be commanded?

> The maximum rate at which minimum impulses can be commanded is approximately five per second. This applies to the pulse mode, which is selected by a DSKY entry (verb 76) when the PGNS is in control and operating in the attitude hold mode.

