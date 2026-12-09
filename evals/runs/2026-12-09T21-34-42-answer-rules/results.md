# Agentic search eval: 2026-12-09T21-34-42-answer-rules

19 cases (16 needing two or more pages, 3 single-page controls), each asked single-shot and agentic. Spend $0.77 (cap $3); ledger total $2.22 of $5.
Models: agent and answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3. Caps: 8 model calls and 12 tool calls a question.
Every case ran in both modes.

A pass is every fact stated (a whole term with its unit) and, for every fact, its page cited. Pages cited, steps, tool calls, latency and cost are means per question.

| mode | multi-page | controls | all | facts stated | every page cited | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|---|
| single-shot | 14/16 | 3/3 | 17/19 | 17/19 | 17/19 | 2.4 | 1.0 | 0.0 | 3.3 s | $0.019 |
| agentic | 16/16 | 3/3 | 19/19 | 19/19 | 19/19 | 2.1 | 2.1 | 2.2 | 8.6 s | $0.022 |

| case | kind | single-shot | pages cited | agentic | pages cited | steps | tool calls | latency | cost |
|---|---|---|---|---|---|---|---|---|---|
| ag-01 | compare | pass | 365, 370, 385, 386 | pass | 365, 376, 385 | 2 | 2 | 7.9 s | $0.019 |
| ag-02 | compare | pass | 365, 385, 386 | pass | 365, 386 | 2 | 2 | 7.0 s | $0.019 |
| ag-03 | compare | fail (uncited) | 365, 366 | pass | 366, 376, 386 | 2 | 2 | 6.9 s | $0.017 |
| ag-04 | follow | pass | 184, 348 | pass | 184, 348 | 2 | 2 | 8.1 s | $0.020 |
| ag-05 | combine | pass | 348, 365, 366 | pass | 348, 366 | 2 | 2 | 8.5 s | $0.018 |
| ag-06 | combine | pass | 370, 385 | pass | 370, 385 | 2 | 2 | 10.6 s | $0.019 |
| ag-07 | compare | pass | 365, 385, 386, 417 | pass | 365, 386, 417 | 3 | 4 | 10.0 s | $0.041 |
| ag-08 | combine | pass | 171, 311 | pass | 171, 311 | 2 | 3 | 9.9 s | $0.027 |
| ag-09 | follow | pass | 184, 428 | pass | 184, 428 | 2 | 2 | 5.9 s | $0.021 |
| ag-10 | follow | pass | 340, 591, 597 | pass | 340, 591, 597 | 2 | 2 | 9.6 s | $0.021 |
| ag-11 | compare | pass | 461, 609 | pass | 461, 609 | 2 | 2 | 6.9 s | $0.020 |
| ag-12 | compare | pass | 366, 386 | pass | 366, 386 | 2 | 2 | 12.2 s | $0.018 |
| ag-13 | compare | pass | 365, 366, 386 | pass | 365, 386 | 2 | 2 | 8.4 s | $0.018 |
| ag-14 | combine | pass | 196, 405 | pass | 196, 405 | 2 | 2 | 7.9 s | $0.018 |
| ag-15 | compare | fail (ungrounded) | 376, 386 | pass | 366, 386 | 2 | 2 | 8.1 s | $0.020 |
| ag-16 | follow | pass | 200, 201, 591, 597 | pass | 201, 591, 597 | 3 | 4 | 16.9 s | $0.046 |
| ct-01 | control | pass | 461 | pass | 461 | 2 | 2 | 7.4 s | $0.021 |
| ct-02 | control | pass | 91 | pass | 91 | 2 | 2 | 6.6 s | $0.018 |
| ct-03 | control | pass | 715 | pass | 715 | 2 | 1 | 4.2 s | $0.012 |

## Agentic traces

**ag-01** (pass, answered): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

- step 1: search("descent propulsion helium relief valve cracking pressure") -> pages 365, 385, 370, 376
- step 1: search("ascent propulsion helium relief valve cracking pressure") -> pages 385, 376, 370, 354

> The ascent propulsion section's relief valve opens at the lower pressure. Its cracking pressure is 245 psia. The descent propulsion section's relief valve assembly has a cracking pressure of 260 psi.

**ag-02** (pass, answered): How much usable oxidizer do the descent and the ascent propellant tanks hold?

- step 1: search("descent propellant tank usable oxidizer capacity") -> pages 365, 386, 417, 597, 370
- step 1: search("ascent propellant tank usable oxidizer capacity") -> pages 386, 365, 417, 597, 385

> The handbook lists these usable oxidizer figures for the propellant tanks:
> - **Descent:** 10,730 pounds.
> - **Ascent:** 3,087 pounds.

**ag-03** (pass, answered): What is the combustion chamber pressure of the descent engine, and of the ascent engine?

- step 1: search("descent engine combustion chamber pressure") -> pages 366, 386, 376
- step 1: search("ascent engine combustion chamber pressure") -> pages 376, 386, 366

> - The descent engine's nominal combustion chamber pressure is 103.4 psia.
> - The ascent engine's combustion chamber pressure is 120 psia.

**ag-04** (pass, answered): Setting the ENG ARM switch to DES arms the descent engine. Which valves in the descent engine assembly does that open, and which block of the descent engine control assembly receives the DESCENT ENGINE ARM signal from the S&C control assembly?

- step 1: search("ENG ARM switch DES descent engine arm valves open") -> pages 348, 196, 200
- step 1: search("DESCENT ENGINE ARM signal S&C control assembly DECA") -> pages 200, 196, 184

> Setting the switch to DES opens the two actuator isolation valves (pre-valves). They are solenoid-operated and arranged in parallel for redundancy. Opening them lets actuation fuel flow to the four pilot valves just before those valves open. The DESCENT ENGINE ARM signal from the S&C control assembly goes into the ENGINE CONTROL LOGIC block of the DECA.

**ag-05** (pass, answered): In what throttle range must the descent engine not be operated, and between what throttle settings do its flow control valves pass from cavitating to not cavitating?

- step 1: search("descent engine throttle range must not be operated") -> pages 366, 196, 348, 184
- step 1: search("flow control valves cavitating venturi throttle setting") -> pages 348, 366, 201

> The descent engine must not be operated in the 65% to 92.5% throttling range. In that range the cavitating venturis of the flow control valves become unpredictable. This can give an improper fuel-oxidizer mixture ratio, which causes excessive engine erosion and early combustion chamber burn-through. The flow control valves change between cavitation and noncavitation between 70% and 80% throttle.

**ag-06** (pass, answered): Above what helium manifold pressure does the ASC HI REG caution light come on, and what is the maximum lockup pressure of the ascent helium pressure regulator assemblies?

- step 1: search("ASC HI REG caution light helium manifold pressure") -> pages 370, 376, 385
- step 1: search("ascent helium pressure regulator maximum lockup pressure") -> pages 385, 370, 376

> The ASC HI REG caution light comes on when helium manifold pressure rises above 220 psia. This happens if both regulators in the same flow path fail open. The maximum lockup pressure of the helium pressure regulator assemblies is 203 psia.

**ag-07** (pass, answered): Compare the propellant tank proof pressures of the reaction control subsystem, the ascent propulsion section and the descent propulsion section.

- step 1: search("RCS propellant tank proof pressure") -> pages 417, 365, 386
- step 1: search("ascent propulsion propellant tank proof pressure") -> pages 365, 417, 386
- step 1: search("descent propulsion propellant tank proof pressure") -> pages 365, 386, 417, 385
- step 2: read_page(417) -> pages 417

> Proof pressures of the propellant tanks:
> - Reaction control subsystem: 333 psia.
> - Ascent propulsion section: 333 psia.
> - Descent propulsion section: 360 psia.

**ag-08** (pass, answered): What is the landing radar's maximum power consumption, how many beams does its velocity sensor use, and at what angle is its antenna tilted in position No. 1?

- step 1: search("landing radar power consumption") -> pages 311, 39, 171, 461
- step 1: search("landing radar velocity sensor beams") -> pages 311, 171
- step 1: search("landing radar antenna position No. 1 tilt angle") -> pages 171, 39, 155

> - The landing radar's maximum power consumption is 147 watts dc, against 125 watts dc nominal.
> - Its velocity sensor is continuous-wave and uses three beams.
> - In antenna position No. 1 (powered descent), the antenna boresight is oriented 24° with respect to the LM X-axis.

**ag-09** (pass, answered): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

- step 1: search("DECA power supply receives 115-volt 400-cps and d-c power from") -> pages 184, 428, 461
- step 1: search("EPS inverters sync pulse rate") -> pages 439, 428

> The DECA's power supply also receives +15- and -15-volt d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS from the PCMTEA.

**ag-10** (pass, answered): Which relay in the ED relay box does the DES START switch energize, and which valve in the descent helium pressurization section does its command open?

- step 1: search("DES START switch energizes relay ED relay box") -> pages 591, 597, 340
- step 1: search("descent helium pressurization valve opened by ED relay descent engine start") -> pages 591, 597

> The DES START switch energizes relay K14 in the ED relay box. K14's contacts route power to the ambient helium isolation valve. The He PRESS DES START switch sends the AMB He ISOL VLV OPEN CMD to that valve.

**ag-11** (pass, answered): What is the open-circuit voltage of the ED batteries, and what is the operating voltage limit of the LM's d-c circuit breakers?

- step 1: search("ED batteries open-circuit voltage") -> pages 609, 461, 591, 597
- step 1: search("d-c circuit breakers operating voltage limit") -> pages 461, 428

> The ED batteries (systems A and B) have an open-circuit voltage of 37.1 volts dc. The LM's d-c circuit breakers have an operating voltage limit of 32.5 volts, against a nominal operating voltage of 28 volts.

**ag-12** (pass, answered): Compare the nozzle exit diameters and overall lengths of the descent engine and the ascent engine.

- step 1: search("descent engine nozzle exit diameter overall length") -> pages 366, 386, 361, 196
- step 1: search("ascent engine nozzle exit diameter overall length") -> pages 386, 366, 376, 361

> The descent engine is larger on both measures:
> - Descent engine: nozzle exit diameter 59 inches and overall length 85 inches.
> - Ascent engine: nozzle exit diameter 34 inches and overall length 47 inches.

**ag-13** (pass, answered): What absolute filtration do the descent propellant filters provide, and the ascent engine's propellant filters?

- step 1: search("descent propellant filter absolute filtration microns") -> pages 365, 386, 385
- step 1: search("ascent engine propellant filter absolute filtration microns") -> pages 365, 386, 376

> The descent propellant filters provide 60 microns of absolute filtration, with a nominal filtration of 40 microns. The ascent engine's propellant filters provide 200 microns of absolute filtration, with a nominal filtration of 175 microns.

**ag-14** (pass, answered): In the pulse mode, how far must the ACA be moved from detent to command an impulse, and what is the shortest pulse an RCS thruster fires?

- step 1: search("pulse mode ACA moved out of detent impulse") -> pages 196, 184
- step 1: search("minimum impulse RCS thruster pulse duration") -> pages 405, 196

> In pulse mode, the ACA must be moved beyond 2.5° from the detent to command an impulse. It must be returned briefly to detent between impulse commands. The shortest pulse an RCS thruster (TCA) fires is 13 milliseconds, at 21 volts.

**ag-15** (pass, answered): How does the ascent engine's thrust compare with the descent engine's thrust at full throttle and at minimum?

- step 1: search("ascent engine thrust lbs") -> pages 376, 386, 385, 366
- step 1: search("descent engine thrust full throttle minimum throttle") -> pages 366, 386, 348, 365, 184

> The ascent engine has a single fixed thrust of 3,500 pounds, and the passages give no throttle range for it. The descent engine is throttleable. Its nominal full-throttle thrust is 9,870 pounds (94%), and its minimum thrust is 1,050 pounds (10%).
> - **Full throttle:** the descent engine's 9,870 pounds is above the ascent engine's 3,500 pounds.
> - **Minimum:** the descent engine's 1,050 pounds is below the ascent engine's 3,500 pounds.

**ag-16** (pass, answered): What fires the descent propellant pressurization with supercritical helium, after what delay, and what does the supercritical helium pass through on its way to the propellant tanks?

- step 1: search("supercritical helium pressurization descent propellant tanks squib valve delay") -> pages 370, 597, 591
- step 1: search("supercritical helium path heat exchanger regulator to propellant tanks") -> pages 201, 370, 376
- step 2: search("descent engine start relay K9 supercritical helium pressurization 1.3 second delay") -> pages 597, 591
- step 2: search("supercritical helium tank burst disc heat exchanger descent propellant tanks flow") -> pages 354, 201, 597, 591

> The descent engine-on command from the CES fires the supercritical helium pressurization. It energizes relay K9 after a delay of 1.3 ± 0.5 seconds. The K9 contacts send power to the supercritical helium isolation valve. On its way to the propellant tanks, the supercritical helium passes through that isolation valve (labelled SHe ISOL VLV) and the fuel/helium heat exchanger.

**ct-01** (pass, answered): What is the transient voltage recovery time of the LM's a-c circuit breakers?

- step 1: search("a-c bus transient voltage recovery time") -> pages 461, 428
- step 1: search("AC circuit breakers transient recovery") -> pages 461, 428, 439

> The transient voltage recovery time for the LM's a-c circuit breakers is 170 milliseconds.

**ct-02** (pass, answered): Which DSKY alarm code means the descent ignition algorithm is not converging?

- step 1: search("descent ignition algorithm not converging alarm code") -> pages 91, 196, 366, 609
- step 1: search("DSKY program alarm codes list") -> pages 91, 82, 78

> Alarm code 01412 means the descent ignition algorithm is not converging. The DSKY alarm code table lists it as "Descent ignition algorithm nonconverging".

**ct-03** (pass, answered): What color is the LM's starboard docking light?

- step 1: search("starboard docking light color") -> pages 715

> The LM's starboard docking light is aviation green. It is an incandescent light with a fixed brightness of 0.15 candlepower minimum.

## Single-shot answers

**ag-01** (pass): Which opens at a lower pressure, the relief valve of the descent propulsion section's helium pressurization or the ascent propulsion section's, and what are their cracking pressures?

> The ascent propulsion section's relief valve opens at the lower pressure. Its cracking pressure is 245 psia, while the descent section's relief valve cracks at 260 psi.

**ag-02** (pass): How much usable oxidizer do the descent and the ascent propellant tanks hold?

> The descent propellant tanks hold 10,730 pounds of usable oxidizer. The ascent propellant tanks hold 3,087 pounds of usable oxidizer.

**ag-03** (fail): What is the combustion chamber pressure of the descent engine, and of the ascent engine?

> The descent engine's nominal combustion chamber pressure is 103.4 psia.

**ag-04** (pass): Setting the ENG ARM switch to DES arms the descent engine. Which valves in the descent engine assembly does that open, and which block of the descent engine control assembly receives the DESCENT ENGINE ARM signal from the S&C control assembly?

> Setting the ENG ARM switch to DES opens the solenoid-operated actuator isolation valves (the pre-valves), which let actuation fuel flow to the pilot valves just before they open. The four pilot valves do not open until the START pushbutton is pressed or an engine-on command is initiated. The DESCENT ENGINE ARM signal from the S&C control assembly goes to the ENGINE CONTROL LOGIC block of the descent engine control assembly. An ENABLE signal derived from that arm line also goes to the POWER SUPPLY block.

**ag-05** (pass): In what throttle range must the descent engine not be operated, and between what throttle settings do its flow control valves pass from cavitating to not cavitating?

> The descent engine must not be operated in the throttling range of 65% to 92.5%. In that range the cavitating venturis of the flow control valves behave unpredictably, which can give an improper fuel-oxidizer mixture ratio, excessive engine erosion and early combustion chamber burn-through. The flow control valves go from cavitation to noncavitation between 70% and 80% throttle.

**ag-06** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on, and what is the maximum lockup pressure of the ascent helium pressure regulator assemblies?

> The ASC HI REG caution light comes on when pressure in the ascent helium manifold rises above 220 psia, which happens if both regulators in the same flow path fail open. The maximum lockup pressure of the ascent helium pressure regulator assemblies is 203 psia.

**ag-07** (pass): Compare the propellant tank proof pressures of the reaction control subsystem, the ascent propulsion section and the descent propulsion section.

> The reaction control subsystem and the ascent propulsion section have the same propellant tank proof pressure, and the descent propulsion section's is higher.
> - Reaction control subsystem: 333 psia.
> - Ascent propulsion section: 333 psia.
> - Descent propulsion section: 360 psia.

**ag-08** (pass): What is the landing radar's maximum power consumption, how many beams does its velocity sensor use, and at what angle is its antenna tilted in position No. 1?

> The landing radar uses up to 147 watts dc at maximum. Its velocity sensor is a continuous-wave, three-beam unit. In antenna position No. 1, the antenna is tilted 24° with respect to the LM X-axis.

**ag-09** (pass): Besides 115-volt, 400-cps power from the EPS, what d-c power does the DECA's power supply receive and from where, and what sync pulse rate do the EPS inverters receive?

> Besides the 115-volt, 400-cps power from the EPS, the DECA's power supply receives +15 and -15 volts of d-c power from the ATCA. The EPS inverters receive sync pulses at 6.4 KPPS, sent from the PCMTEA.

**ag-10** (pass): Which relay in the ED relay box does the DES START switch energize, and which valve in the descent helium pressurization section does its command open?

> The DES START switch energizes relay K14 in the ED relay box. K14's contacts route power to the ambient helium isolation valve. In the descent helium pressurization section, the switch's command opens the AMB He ISOL VLV, the ambient helium isolation valve.

**ag-11** (pass): What is the open-circuit voltage of the ED batteries, and what is the operating voltage limit of the LM's d-c circuit breakers?

> The ED batteries (systems A and B) have an open-circuit voltage of 37.1 volts dc. The LM's d-c circuit breakers have an operating voltage of 28 volts and an operating voltage limit of 32.5 volts.

**ag-12** (pass): Compare the nozzle exit diameters and overall lengths of the descent engine and the ascent engine.

> The descent engine has a nozzle exit diameter of 59 inches and an overall length of 85 inches. The ascent engine has a nozzle exit diameter of 34 inches and an overall length of 47 inches.

**ag-13** (pass): What absolute filtration do the descent propellant filters provide, and the ascent engine's propellant filters?

> - The descent propellant filters provide 60 microns absolute filtration.
> - The ascent engine's propellant filters provide 200 microns absolute filtration.

**ag-14** (pass): In the pulse mode, how far must the ACA be moved from detent to command an impulse, and what is the shortest pulse an RCS thruster fires?

> In the pulse mode, the ACA must be moved beyond 2.5° from the detent position to command an impulse. It must be brought back to detent between each impulse command. The shortest pulse an RCS thruster fires is 13 milliseconds, at 21 volts.

**ag-15** (fail): How does the ascent engine's thrust compare with the descent engine's thrust at full throttle and at minimum?

> The ascent engine produces 3,500 pounds of thrust.

**ag-16** (pass): What fires the descent propellant pressurization with supercritical helium, after what delay, and what does the supercritical helium pass through on its way to the propellant tanks?

> The descent propellant pressurization with supercritical helium is fired by the DESCENT ENGINE - ON command, after a 1.3 ± 0.5 second delay. That input energizes relay K9. The K9 contacts route power to the supercritical helium isolation valve. On its way to the propellant tanks, the supercritical helium passes through the fuel/helium heat exchanger.

**ct-01** (pass): What is the transient voltage recovery time of the LM's a-c circuit breakers?

> The transient voltage recovery time of the LM's a-c circuit breakers is 170 milliseconds.

**ct-02** (pass): Which DSKY alarm code means the descent ignition algorithm is not converging?

> Alarm code 01412 means the descent ignition algorithm is nonconverging.

**ct-03** (pass): What color is the LM's starboard docking light?

> The LM's starboard docking light is aviation green. It is an incandescent light with a fixed brightness of 0.15 candlepower minimum.

