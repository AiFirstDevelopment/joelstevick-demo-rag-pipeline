# Multi-modal eval: 2026-12-09T20-47-26-multimodal

24 cases, each asked text-only and multi-modal. Spend $1.36 (cap $3); ledger total $1.49 of $10.
Models: answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3; readings by the vision model in readings.json.
Every case ran in both modes.
No model errors.

| mode | diagram | table | text (controls) | all | source page in context | source page cited |
|---|---|---|---|---|---|---|
| text-only (OCR) | 6/12 | 8/8 | 4/4 | 18/24 | 24/24 | 18/24 |
| multi-modal | 12/12 | 8/8 | 4/4 | 24/24 | 24/24 | 24/24 |

| case | kind | text-only | multi-modal | pictures sent |
|---|---|---|---|---|
| mm-01 | diagram | fail | pass | n180, n39, n376 |
| mm-02 | diagram | pass | pass | n184, n412, n417 |
| mm-03 | diagram | pass | pass | n67, n405, n417 |
| mm-04 | diagram | pass | pass | n67, n184, n405 |
| mm-05 | diagram | fail (ungrounded) | pass | n103, n39, n307 |
| mm-06 | diagram | fail (empty) | pass | n184, n597, n376 |
| mm-07 | diagram | fail (empty) | pass | n200, n340, n591 |
| mm-08 | diagram | fail (empty) | pass | n200, n184, n591 |
| mm-09 | diagram | pass | pass | n405, n385, n386 |
| mm-10 | diagram | fail (empty) | pass | n405, n354, n439 |
| mm-11 | diagram | pass | pass | n361, n366, n319 |
| mm-12 | diagram | pass | pass | n361, n366, n200 |
| mm-13 | table | pass | pass | n307, n39, n138 |
| mm-14 | table | pass | pass | n307, n103, n39 |
| mm-15 | table | pass | pass | n196, n439, n39 |
| mm-16 | table | pass | pass | n196, n39, n439 |
| mm-17 | table | pass | pass | n196, n200, n91 |
| mm-18 | table | pass | pass | n78, n39, n138 |
| mm-19 | table | pass | pass | n78, n311, n67 |
| mm-20 | table | pass | pass | n417, n405, n412 |
| tx-01 | text | pass | pass | n180, n78, n405 |
| tx-02 | text | pass | pass | n184, n405, n103 |
| tx-03 | text | pass | pass | n361, n365 |
| tx-04 | text | pass | pass | n361, n597, n200 |

## Answers

**mm-01 text** (fail): In the descent engine control assembly block diagram, which block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly?

> The descent engine control assembly (DECA) takes these signals. Engine-on commands from the LGC or AGS reach the DECA through the S&C control assemblies. When the DECA receives the engine arm and start discretes from those assemblies, it commands the descent engine on.

**mm-01 multimodal** (pass): In the descent engine control assembly block diagram, which block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly?

> The ENGINE CONTROL LOGIC block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly. It outputs ENGINE ON and ENGINE ARM to the descent engine.

**mm-02 text** (pass): What power does the DECA power supply receive from the EPS?

> The DECA block diagram shows 115 volts, 400 cps power coming from the EPS. The same 115 volts, 400 cps is shown going on to the gimbal drive actuators (GDA).

**mm-02 multimodal** (pass): What power does the DECA power supply receive from the EPS?

> The DECA power supply receives 115V, 400 CPS power from the EPS. That power is a separate input from the +15 and -15 volt d-c power, which comes from the ATCA.

**mm-03 text** (pass): At what rate does the abort sensor assembly's frequency divider receive pulses from the AEA?

> The frequency divider in the abort sensor assembly receives pulses from the AEA at 128 KPPS (kilopulses per second).

**mm-03 multimodal** (pass): At what rate does the abort sensor assembly's frequency divider receive pulses from the AEA?

> The frequency divider receives a 128 KPPS signal from the AEA.

**mm-04 text** (pass): In the canted thrust selection logic, what thrust vector does the AEA assume when the APS discrete is APS OFF?

> When the APS discrete is APS OFF, the AEA assumes a noncanted thrust vector. The AEA assumes the canted thrust direction whenever the APS-on discrete is received, whatever the DEDA selection.

**mm-04 multimodal** (pass): In the canted thrust selection logic, what thrust vector does the AEA assume when the APS discrete is APS OFF?

> When the APS discrete is APS OFF, the AEA assumes a noncanted thrust vector.

**mm-05 text** (fail): What is the beam angle gamma in the landing radar's beam configuration?

_nothing shown: ungrounded_

**mm-05 multimodal** (pass): What is the beam angle gamma in the landing radar's beam configuration?

> The beam angle gamma (Γ) in the landing radar's beam configuration is 19° 45' 00".

**mm-06 text** (fail): In the descent engine control schematic, which relay is labelled MANUAL DES ENG START?

_nothing shown: empty_

**mm-06 multimodal** (pass): In the descent engine control schematic, which relay is labelled MANUAL DES ENG START?

> Relay K7 is the one labelled MANUAL DES ENG START in the descent engine control schematic.

**mm-07 text** (fail): In sheet 2 of the descent engine control schematic, which valve sits between the supercritical helium tank and the fuel/helium heat exchanger?

_nothing shown: empty_

**mm-07 multimodal** (pass): In sheet 2 of the descent engine control schematic, which valve sits between the supercritical helium tank and the fuel/helium heat exchanger?

> The valve is the SHe ISOL VLV, the supercritical helium isolation valve. The supercritical helium tank feeds it, and it is controlled from relay box B.

**mm-08 text** (fail): How many propellant shutoff pilot valves does sheet 2 of the descent engine control schematic show?

_nothing shown: empty_

**mm-08 multimodal** (pass): How many propellant shutoff pilot valves does sheet 2 of the descent engine control schematic show?

> Sheet 2 of the descent engine control schematic labels the valves "PRPLNT SHUTOFF PILOT VLVS (4)", so it shows 4 of them. The handbook text agrees that there are four solenoid-operated pilot valves, which open together to let actuation fuel open the propellant shutoff valves.

**mm-09 text** (pass): In the RCS helium pressure regulator assembly, what is at the outlet after the secondary regulator?

> The figure of the helium pressure regulator assembly labels a flow limiter among the secondary regulator's parts, which points to it being at the outlet. The figure text is garbled, so this reading of the layout is not certain.

**mm-09 multimodal** (pass): In the RCS helium pressure regulator assembly, what is at the outlet after the secondary regulator?

> The outlet after the secondary regulator in the helium pressure regulator assembly has a flow limiter. The secondary regulator's regulated pressure (Pr) reaches the OUTLET on the right through a FLOW LIMITER.

**mm-10 text** (fail): In the RCS relief valve assembly, which part does the punch pierce, just downstream of the inlet?

_nothing shown: empty_

**mm-10 multimodal** (pass): In the RCS relief valve assembly, which part does the punch pierce, just downstream of the inlet?

> The punch pierces the burst disk, which sits just downstream of the inlet. The punch is a cone-shaped part located downstream of the burst disk.

**mm-11 text** (pass): What burst disk rupture pressure do the notes on the ascent propulsion simplified functional flow diagram give?

> The notes on the ascent propulsion simplified functional flow diagram give a burst disk rupture pressure of 238 psia. The same notes give a relief valve cracking pressure of 245 psia, a full flow pressure of 250 psia and a reseat pressure of 225 psia.

**mm-11 multimodal** (pass): What burst disk rupture pressure do the notes on the ascent propulsion simplified functional flow diagram give?

> The notes on the ascent propulsion flow diagram give a burst disk rupture pressure of 238 psia. The same note group lists a cracking pressure of 245 psia, a full flow pressure of 250 psia and a reseat pressure of 225 psia.

**mm-12 text** (pass): What filter rating is shown in the helium line below helium tank No. 2 in the ascent propulsion flow diagram?

> The ascent propulsion data table gives the helium filters an absolute filtration of 15 microns and a nominal filtration of 5 microns.

**mm-12 multimodal** (pass): What filter rating is shown in the helium line below helium tank No. 2 in the ascent propulsion flow diagram?

> The helium line below helium tank No. 2 has a 15 microns ABS filter. The helium filters are listed with an absolute filtration of 15 microns.

**mm-13 text** (pass): What is the rendezvous radar transponder's radiated power?

> The rendezvous radar transponder's radiated power is 300 mw.

**mm-13 multimodal** (pass): What is the rendezvous radar transponder's radiated power?

> The rendezvous radar transponder radiates 300 mw.

**mm-14 text** (pass): What is the landing radar's heater power consumption?

> The landing radar's heater power consumption is 44 watts dc at most.

**mm-14 multimodal** (pass): What is the landing radar's heater power consumption?

> The landing radar's heater power consumption is 44 watts dc (maximum).

**mm-15 text** (pass): What color is the LM's port docking light?

> The port docking light is aviation red. It is an incandescent light rated at a minimum of 0.15 candlepower, with fixed brightness.

**mm-15 multimodal** (pass): What color is the LM's port docking light?

> The port docking light is aviation red.

**mm-16 text** (pass): How bright is the LM's tracking light?

> The tracking light is a gaseous discharge light with a white beam rated at 9,000 effective beam candlepower. Its brightness is fixed, so it cannot be adjusted.

**mm-16 multimodal** (pass): How bright is the LM's tracking light?

> The tracking light is rated at 9,000 effective beam candlepower. It is a white gaseous-discharge light, and its brightness is fixed.

**mm-17 text** (pass): What color are the LUNAR CONTACT lights?

> The LUNAR CONTACT lights are blue. They are integral incandescent lights with a fixed brightness.

**mm-17 multimodal** (pass): What color are the LUNAR CONTACT lights?

> The LUNAR CONTACT lights are blue.

**mm-18 text** (pass): What does DSKY alarm code 01412 mean?

> DSKY alarm code 01412 means the descent ignition algorithm is nonconverging.

**mm-18 multimodal** (pass): What does DSKY alarm code 01412 mean?

> DSKY alarm code 01412 means the descent ignition algorithm is nonconverging.

**mm-19 text** (pass): What is Rigel's code in the planet and star codes table?

> Rigel (Beta Orionis) has code 12 in the planet and star codes table.

**mm-19 multimodal** (pass): What is Rigel's code in the planet and star codes table?

> Rigel (Beta Orionis) has code 12 in the planet and star codes table.

**mm-20 text** (pass): What is the a-c circuit breaker's transient voltage recovery time?

> The a-c circuit breaker's transient voltage recovery time is 170 milliseconds.

**mm-20 multimodal** (pass): What is the a-c circuit breaker's transient voltage recovery time?

> The a-c circuit breaker's transient voltage recovery time is 170 milliseconds.

**tx-01 text** (pass): Which DSKY verb selects the pulse mode of attitude control?

> Verb 76 selects the pulse mode, which is minimum impulse control. It is entered on the DSKY when the PGNS is in control and operating in the attitude hold mode.

**tx-01 multimodal** (pass): Which DSKY verb selects the pulse mode of attitude control?

> Verb 76 selects the pulse mode, also called minimum impulse control. It is entered at the DSKY when the PGNS is in control and operating in the attitude hold mode.

**tx-02 text** (pass): In pulse mode, how many minimum impulses a second can be commanded at most?

> The maximum rate at which minimum impulses can be commanded in pulse mode is approximately five per second. The ACA must be returned momentarily to the detent position between each impulse command.

**tx-02 multimodal** (pass): In pulse mode, how many minimum impulses a second can be commanded at most?

> The most that can be commanded is about five minimum impulses per second. This applies to PGNS pulse mode (minimum impulse control), where the ACA must be returned momentarily to the detent position between each impulse command.

**tx-03 text** (pass): How long before the fuel does the oxidizer reach the descent engine's injector?

> The oxidizer reaches the descent engine's injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to create this lead. The lead prevents a fuel lead, which would cause rough engine starts.

**tx-03 multimodal** (pass): How long before the fuel does the oxidizer reach the descent engine's injector?

> The oxidizer reaches the injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to produce this lead. This prevents a fuel lead, which would cause rough engine starts.

**tx-04 text** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia, which is the acceptable limit. This happens if both regulators in the same flow path fail open.

**tx-04 multimodal** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia. This happens if both regulators in the same flow path fail open.

