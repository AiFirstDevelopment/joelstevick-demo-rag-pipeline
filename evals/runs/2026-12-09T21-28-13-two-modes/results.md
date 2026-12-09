# Agentic search eval: 2026-12-09T21-28-13-two-modes

19 cases (16 needing two or more pages, 3 single-page controls), each asked single-shot and agentic. Spend $0.77 (cap $3); ledger total $1.45 of $5.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (a whole term with its unit) and, for every fact, its page cited. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 16/16 | 3/3 | 19/19 | 19/19 | 19/19 | 2.6 | 1.0 | 0.0 | 3.3 s | $0.019 |
| agentic | 11/16 | 3/3 | 14/19 | 14/19 | 14/19 | 1.7 | 2.1 | 2.2 | 7.7 s | $0.021 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| ag-01 | compare | pass | 365, 370, 385, 386 | pass | 365, 370, 385 | 2 | 2 | 6.8 s | $0.018 |
| ag-02 | compare | pass | 365, 385, 386 | pass | 365, 386 | 2 | 2 | 7.6 s | $0.019 |
| ag-03 | compare | pass | 365, 366, 376, 386 | pass | 366, 376, 386 | 2 | 2 | 6.2 s | $0.017 |
| ag-04 | follow | pass | 184, 348 | fail (overlong) | 348 | 2 | 2 | 8.8 s | $0.021 |
| ag-05 | combine | pass | 348, 365, 366 | pass | 348, 366 | 2 | 2 | 6.9 s | $0.018 |
| ag-06 | combine | pass | 370, 385 | pass | 370, 385 | 2 | 2 | 6.0 s | $0.018 |
| ag-07 | compare | pass | 365, 385, 386, 417 | fail (ungrounded) |  | 3 | 4 | 17.0 s | $0.042 |
| ag-08 | combine | pass | 171, 311 | fail (overlong) | 311 | 2 | 3 | 8.6 s | $0.027 |
| ag-09 | follow | pass | 184, 428 | pass | 184, 428 | 2 | 2 | 6.5 s | $0.021 |
| ag-10 | follow | pass | 340, 591, 597 | pass | 340, 591, 597 | 2 | 2 | 9.5 s | $0.022 |
| ag-11 | compare | pass | 461, 609 | pass | 461, 609 | 2 | 2 | 7.4 s | $0.020 |
| ag-12 | compare | pass | 366, 386 | fail (ungrounded) |  | 2 | 2 | 7.1 s | $0.019 |
| ag-13 | compare | pass | 365, 366, 386 | pass | 365, 386 | 2 | 2 | 7.0 s | $0.019 |
| ag-14 | combine | pass | 196, 405 | fail (ungrounded) |  | 2 | 2 | 6.9 s | $0.019 |
| ag-15 | compare | pass | 366, 376, 386 | pass | 366, 376, 386 | 2 | 2 | 9.1 s | $0.021 |
| ag-16 | follow | pass | 200, 201, 354, 591, 597 | pass | 201, 591, 597 | 3 | 3 | 10.6 s | $0.039 |
| ct-01 | control | pass | 461 | pass | 461 | 2 | 2 | 6.3 s | $0.019 |
| ct-02 | control | pass | 91 | pass | 91 | 2 | 2 | 5.1 s | $0.018 |
| ct-03 | control | pass | 715 | pass | 715 | 2 | 1 | 3.4 s | $0.012 |

## Agentic traces

**ag-01** (pass, answered): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

- step 1: search("DPS helium relief valve cracking pressure") -> pages 365, 385, 370, 376
- step 1: search("APS helium pressurization relief valve cracking pressure") -> pages 385, 370, 376

> The ascent section's relief valve opens at the lower pressure. Its cracking pressure is 245 psia. The descent section's relief valve cracks at 260 psi.

**ag-02** (pass, answered): How much usable oxidizer do the descent and the ascent propellant tanks hold?

- step 1: search("descent propellant tanks usable oxidizer capacity") -> pages 365, 386, 417, 597, 370
- step 1: search("ascent propellant tanks usable oxidizer capacity") -> pages 386, 365, 417, 597, 385

> The usable oxidizer figures are:
> - Descent propellant tanks: 10,730 pounds.
> - Ascent propellant tanks: 3,087 pounds.

**ag-03** (pass, answered): What is the combustion chamber pressure of the descent engine, and of the ascent engine?

- step 1: search("descent engine combustion chamber pressure") -> pages 366, 386, 348
- step 1: search("ascent engine combustion chamber pressure") -> pages 376, 386, 366

> - Descent engine: the nominal combustion chamber pressure is 103.4 psia.
> - Ascent engine: the combustion chamber pressure is 120 psia.

**ag-04** (fail, answered): Setting the ENG ARM switch to DES arms the descent engine. Which valves in the descent engine assembly does that open, and which block of the descent engine control assembly receives the DESCENT ENGINE ARM signal from the S&C control assembly?

- step 1: search("ENG ARM switch DES descent engine arm valves open") -> pages 348, 196, 201, 200
- step 1: search("DESCENT ENGINE ARM signal S&C control assembly DECA") -> pages 200, 196, 184

> The ENG ARM switch in the DES position opens the actuator isolation valves, also called pre-valves. There are two of them, arranged in parallel for redundancy, and they are solenoid-operated. They sit in the fuel line that feeds the four pilot valves. Opening them lets actuation fuel flow to the pilot valves just before those valves open.

**ag-05** (pass, answered): In what throttle range must the descent engine not be operated, and between what throttle settings do its flow control valves pass from cavitating to not cavitating?

- step 1: search("descent engine throttle range must not be operated unstable") -> pages 366, 348
- step 1: search("cavitating venturi flow control valves throttle setting cavitating to non-cavitating") -> pages 348, 366, 201

> The descent engine must not be operated in the 65% to 92.5% throttle range. In that range the cavitating venturis of the flow control valves behave unpredictably. That can cause an improper fuel-oxidizer mixture ratio, excessive engine erosion and early combustion chamber burn-through. The valves go from cavitating to not cavitating between 70% and 80% throttle.

**ag-06** (pass, answered): Above what helium manifold pressure does the ASC HI REG caution light come on, and what is the maximum lockup pressure of the ascent helium pressure regulator assemblies?

- step 1: search("ASC HI REG caution light helium manifold pressure") -> pages 370, 376, 385, 412
- step 1: search("ascent helium pressure regulator maximum lockup pressure") -> pages 385, 370

> The ASC HI REG caution light comes on when the helium manifold pressure rises above 220 psia. This happens if both regulators in the same flow path fail open. The maximum lockup pressure of the ascent helium pressure regulator assemblies is 203 psia.

**ag-07** (fail, answered): Compare the propellant tank proof pressures of the reaction control subsystem, the ascent propulsion section and the descent propulsion section.

- step 1: search("RCS propellant tank proof pressure") -> pages 417, 365, 386
- step 1: search("APS propellant tank proof pressure") -> pages 386, 417, 370, 365
- step 1: search("DPS propellant tank proof pressure") -> pages 365, 417, 386, 370
- step 2: read_page(417) -> pages 417

_nothing shown: ungrounded_

**ag-08** (fail, answered): What is the landing radar's maximum power consumption, how many beams does its velocity sensor use, and at what angle is its antenna tilted in position No. 1?

- step 1: search("landing radar power consumption") -> pages 311, 39, 171
- step 1: search("landing radar antenna position No. 1 tilt angle") -> pages 171, 39, 155
- step 1: search("landing radar velocity sensor beams") -> pages 311, 171

> The landing radar's maximum power consumption is 147 watts dc. Its nominal consumption is 125 watts dc. The velocity sensor is a continuous-wave, three-beam unit.

**ag-09** (pass, answered): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

- step 1: search("DECA power supply receives 115-volt 400-cps from EPS and d-c power") -> pages 184, 428, 461
- step 1: search("EPS inverters sync pulse rate from DECA") -> pages 439, 428, 340, 184

> The DECA's power supply also receives +15- and -15-volt d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS from the PCMTEA.

**ag-10** (pass, answered): Which relay in the ED relay box does the DES START switch energize, and which valve in the descent helium pressurization section does its command open?

- step 1: search("DES START switch energizes relay ED relay box") -> pages 591, 597, 340
- step 1: search("descent helium pressurization valve opened by ED relay box command") -> pages 597, 591, 340

> The DES START switch energizes relay K14 in the ED relay box. Its command opens the ambient helium isolation valve.
> - The DES START FIRE/SAFE switch is labeled DESCENT PROPELLANT PREPRESSURIZATION (AMBIENT HELIUM) and energizes relay K14.
> - The K14 contacts route power to the ambient helium isolation valve.
> - The He PRESS DES START switch sends an AMB He ISOL VLV OPEN CMD to the AMB He ISOL VLV.

**ag-11** (pass, answered): What is the open-circuit voltage of the ED batteries, and what is the operating voltage limit of the LM's d-c circuit breakers?

- step 1: search("ED batteries open-circuit voltage") -> pages 609, 461, 591, 597
- step 1: search("d-c circuit breakers operating voltage limit") -> pages 461, 428

> The ED batteries (systems A and B) have an open-circuit voltage of 37.1 volts dc. The LM's d-c circuit breakers have an operating voltage of 28 volts and an operating voltage limit of 32.5 volts.

**ag-12** (fail, answered): Compare the nozzle exit diameters and overall lengths of the descent engine and the ascent engine.

- step 1: search("descent engine nozzle exit diameter and overall length") -> pages 366, 386, 361
- step 1: search("ascent engine nozzle exit diameter and overall length") -> pages 386, 366, 376, 361

_nothing shown: ungrounded_

**ag-13** (pass, answered): What absolute filtration do the descent propellant filters provide, and the ascent engine's propellant filters?

- step 1: search("descent propellant filter absolute filtration microns") -> pages 365, 386, 417
- step 1: search("ascent engine propellant filters absolute filtration") -> pages 365, 376, 386, 370, 385

> - The descent propellant filters provide 60 microns of absolute filtration, with 40 microns nominal.
> - The ascent engine's propellant filters provide 200 microns of absolute filtration, with 175 microns nominal.

**ag-14** (fail, answered): In the pulse mode, how far must the ACA be moved from detent to command an impulse, and what is the shortest pulse an RCS thruster fires?

- step 1: search("pulse mode ACA moved out of detent impulse minimum pulse RCS thruster") -> pages 196, 184
- step 1: search("minimum impulse thruster on time ms") -> pages 405, 196, 385

_nothing shown: ungrounded_

**ag-15** (pass, answered): How does the ascent engine's thrust compare with the descent engine's thrust at full throttle and at minimum?

- step 1: search("ascent engine thrust lbs") -> pages 376, 386, 385
- step 1: search("descent engine thrust maximum minimum throttle range") -> pages 366, 348, 386, 365

> At full throttle the descent engine produces much more thrust than the ascent engine, but at minimum throttle it produces less.
> - **Descent engine, full throttle:** nominal thrust is 9,870 pounds (94%).
> - **Descent engine, minimum:** minimum thrust is 1,050 pounds (10%).
> - **Ascent engine:** the handbook gives a single thrust figure of 3,500 pounds. It lists no separate minimum.

**ag-16** (pass, answered): What fires the descent propellant pressurization with supercritical helium, after what delay, and what does the supercritical helium pass through on its way to the propellant tanks?

- step 1: search("supercritical helium pressurization descent propellant squib valve delay") -> pages 591, 370, 354
- step 1: search("supercritical helium flows through heat exchanger to propellant tanks") -> pages 354, 201, 597
- step 2: search("supercritical helium isolation valve fired descent engine start command sequence to tanks") -> pages 597, 591, 201

> The descent engine ON command fires it, after a delay of 1.3 ± 0.5 seconds. That command energizes relay K9. The K9 contacts route power to the supercritical helium isolation valve. The supercritical helium passes through the fuel/helium heat exchanger.

**ct-01** (pass, answered): What is the transient voltage recovery time of the LM's a-c circuit breakers?

- step 1: search("a-c bus transient voltage recovery time") -> pages 461, 428
- step 1: search("a-c circuit breakers transient voltage recovery") -> pages 461, 405, 428

> The transient voltage recovery time of the LM's a-c circuit breakers is 170 milliseconds.

**ct-02** (pass, answered): Which DSKY alarm code means the descent ignition algorithm is not converging?

- step 1: search("program alarm descent ignition algorithm not converging") -> pages 91, 196, 366, 715
- step 1: search("DSKY alarm code TIG algorithm no convergence") -> pages 91, 67, 82

> Alarm code 01412 means "Descent ignition algorithm nonconverging".

**ct-03** (pass, answered): What color is the LM's starboard docking light?

- step 1: search("starboard docking light color") -> pages 715

> The LM's starboard docking light is aviation green. It is incandescent and gives at least 0.15 candlepower at rated capacity.

## Single-shot answers

**ag-01** (pass): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

> The ascent propulsion section's relief valve opens at the lower pressure. Its cracking pressure is 245 psia. The descent propulsion section's relief valve cracks at 260 psi.

**ag-02** (pass): How much usable oxidizer do the descent and the ascent propellant tanks hold?

> - The descent propellant tanks hold 10,730 pounds of usable oxidizer.
> - The ascent propellant tanks hold 3,087 pounds of usable oxidizer.

**ag-03** (pass): What is the combustion chamber pressure of the descent engine, and of the ascent engine?

> The descent engine's nominal combustion chamber pressure is 103.4 psia. The ascent engine's combustion chamber pressure is 120 psia.

**ag-04** (pass): Setting the ENG ARM switch to DES arms the descent engine. Which valves in the descent engine assembly does that open, and which block of the descent engine control assembly receives the DESCENT ENGINE ARM signal from the S&C control assembly?

> Setting the ENG ARM switch to DES opens the solenoid-operated actuator isolation valves, also called pre-valves, in the descent engine assembly. This lets actuation fuel flow to the pilot valves just before they are opened. The DESCENT ENGINE ARM signal from the S&C control assembly goes into the ENGINE CONTROL LOGIC block of the descent engine control assembly.

**ag-05** (pass): In what throttle range must the descent engine not be operated, and between what throttle settings do its flow control valves pass from cavitating to not cavitating?

> The descent engine must not be operated in the throttling range of 65% to 92.5%. In that range, the cavitating venturis of the flow control valves behave unpredictably, which can give an improper fuel-oxidizer mixture ratio. The flow control valves pass from cavitation to noncavitation between 70% and 80% throttle.

**ag-06** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on, and what is the maximum lockup pressure of the ascent helium pressure regulator assemblies?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia, which happens if both regulators in the same flow path fail open. The maximum lockup pressure of the ascent helium pressure regulator assemblies is 203 psia.

**ag-07** (pass): Compare the propellant tank proof pressures of the reaction control subsystem, the ascent propulsion section and the descent propulsion section.

> The three propellant tank proof pressures are close in size, with the descent section the highest.
> - Reaction control subsystem: 333 psia.
> - Ascent propulsion section: 333 psia.
> - Descent propulsion section: 360 psia.

**ag-08** (pass): What is the landing radar's maximum power consumption, how many beams does its velocity sensor use, and at what angle is its antenna tilted in position No. 1?

> The landing radar uses up to 147 watts dc at maximum power consumption. Its velocity sensor is a continuous-wave, three-beam type. In antenna position No. 1, the antenna boresight is oriented 24° with respect to the LM X-axis.

**ag-09** (pass): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

> Besides the 115V, 400 CPS from the EPS, the DECA's power supply receives +15 and -15 volt d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS, sent from the PCMTEA.

**ag-10** (pass): Which relay in the ED relay box does the DES START switch energize, and which valve in the descent helium pressurization section does its command open?

> The DES START switch energizes relay K14 in the ED relay box. Its command opens the ambient helium isolation valve (AMB He ISOL VLV) in the helium pressurization section of the descent propulsion section.

**ag-11** (pass): What is the open-circuit voltage of the ED batteries, and what is the operating voltage limit of the LM's d-c circuit breakers?

> The ED batteries (systems A and B) have an open-circuit voltage of 37.1 volts dc. The LM's d-c circuit breakers have an operating voltage of 28 volts and an operating voltage limit of 32.5 volts.

**ag-12** (pass): Compare the nozzle exit diameters and overall lengths of the descent engine and the ascent engine.

> The descent engine's nozzle exit diameter is 59 inches, against 34 inches for the ascent engine. The descent engine's overall length is 85 inches, against 47 inches for the ascent engine.

**ag-13** (pass): What absolute filtration do the descent propellant filters provide, and the ascent engine's propellant filters?

> - The descent propellant filters provide 60 microns absolute filtration (40 microns nominal).
> - The ascent engine's propellant filters provide 200 microns absolute filtration (175 microns nominal).

**ag-14** (pass): In the pulse mode, how far must the ACA be moved from detent to command an impulse, and what is the shortest pulse an RCS thruster fires?

> In the pulse mode, the ACA must be moved past 2.5° from the detent position to command an impulse. The ACA must also be returned briefly to detent between each impulse command. The shortest pulse an RCS thruster fires is 13 milliseconds, at 21 volts.

**ag-15** (pass): How does the ascent engine's thrust compare with the descent engine's thrust at full throttle and at minimum?

> The ascent engine has a single thrust of 3,500 pounds. The descent engine produces 9,870 pounds at full throttle, so the ascent engine delivers well under half of that. The descent engine's minimum thrust is 1,050 pounds, about 10% of its range. The ascent engine's 3,500 pounds is more than three times that minimum.

**ag-16** (pass): What fires the descent propellant pressurization with supercritical helium, after what delay, and what does the supercritical helium pass through on its way to the propellant tanks?

> The descent engine ON command, after a 1.3 ± 0.5 second delay, energizes relay K9, which is labeled DESCENT PROPELLANT PRESSURIZATION (SUPERCRITICAL HELIUM). K9 contacts route power to the supercritical helium isolation valve. On its way to the propellant tanks, the supercritical helium passes through the fuel/helium heat exchanger. The heat exchanger has two passes, and it warms the helium to operating temperature with heat from the fuel.

**ct-01** (pass): What is the transient voltage recovery time of the LM's a-c circuit breakers?

> The a-c circuit breakers have a transient voltage recovery time of 170 milliseconds.

**ct-02** (pass): Which DSKY alarm code means the descent ignition algorithm is not converging?

> Alarm code 01412 means the descent ignition algorithm is nonconverging.

**ct-03** (pass): What color is the LM's starboard docking light?

> The LM's starboard docking light is aviation green. It is an incandescent light with a fixed brightness of 0.15 candlepower minimum.

