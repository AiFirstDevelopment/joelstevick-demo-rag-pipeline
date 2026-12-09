# Multi-modal eval: 2026-12-09T21-13-05-three-modes

24 cases, each asked three ways: text-only (OCR), reading (the vision model's reading, no pictures) and multi-modal (the reading and the pictures). Spend $1.73 (cap $2); ledger total $4.95 of $10.
Models: answer claude-sonnet-5-5, rerank claude-haiku-5-5, embeddings bge-m3; readings by the vision model in readings.json.
Every case ran in all three modes.
No model errors.

A pass is every fact stated (as a whole term, score.ts) and the case's page cited. "Facts stated" counts the facts alone, whatever page was cited.

| mode | diagram | table | text (controls) | all | facts stated | source page in context | source page cited |
|---|---|---|---|---|---|---|---|
| text-only (OCR) | 5/12 | 8/8 | 4/4 | 17/24 | 18/24 | 24/24 | 18/24 |
| reading, no pictures | 12/12 | 8/8 | 4/4 | 24/24 | 24/24 | 24/24 | 24/24 |
| multi-modal | 12/12 | 8/8 | 4/4 | 24/24 | 24/24 | 24/24 | 24/24 |

| case | kind | text-only | reading | multi-modal | pictures sent (multi-modal) | own page's picture sent |
|---|---|---|---|---|---|---|
| mm-01 | diagram | fail (empty) | pass | pass | n184, n200, n39 | yes |
| mm-02 | diagram | pass | pass | pass | n184, n428, n461 | yes |
| mm-03 | diagram | pass | pass | pass | n103, n138, n405 | yes |
| mm-04 | diagram | pass | pass | pass | n138, n184, n405 | yes |
| mm-05 | diagram | fail | pass | pass | n171, n39, n311 | yes |
| mm-06 | diagram | fail (empty) | pass | pass | n200, n201, n597 | yes |
| mm-07 | diagram | fail (empty) | pass | pass | n201, n354, n340 | yes |
| mm-08 | diagram | pass | pass | pass | n201, n200, n597 | yes |
| mm-09 | diagram | fail (empty) | pass | pass | n412, n385, n417 | yes |
| mm-10 | diagram | fail (empty) | pass | pass | n412, n354, n506 | yes |
| mm-11 | diagram | pass | pass | pass | n376, n365, n417 | yes |
| mm-12 | diagram | fail | pass | pass | n376, n385, n201 | yes |
| mm-13 | table | pass | pass | pass | n311, n39, n155 | yes |
| mm-14 | table | pass | pass | pass | n311, n103, n39 | yes |
| mm-15 | table | pass | pass | pass | n715, n439, n67 | yes |
| mm-16 | table | pass | pass | pass | n715, n67, n39 | yes |
| mm-17 | table | pass | pass | pass | n715, n200, n91 | yes |
| mm-18 | table | pass | pass | pass | n91, n82, n67 | yes |
| mm-19 | table | pass | pass | pass | n91, n82, n78 | yes |
| mm-20 | table | pass | pass | pass | n461, n405, n428 | yes |
| tx-01 | text | pass | pass | pass | n184, n78, n405 | no |
| tx-02 | text | pass | pass | pass | n405, n184, n103 | no |
| tx-03 | text | pass | pass | pass | n361, n366, n376 | no |
| tx-04 | text | pass | pass | pass | n376, n597, n201 | no |

## Answers

**mm-01 text** (fail): In the descent engine control assembly block diagram, which block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly?

_nothing shown: empty_

**mm-01 reading** (pass): In the descent engine control assembly block diagram, which block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly?

> The ENGINE CONTROL LOGIC block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly. It outputs ENGINE ON and ENGINE ARM to the descent engine.

**mm-01 multimodal** (pass): In the descent engine control assembly block diagram, which block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly?

> The ENGINE CONTROL LOGIC block takes the ON-OFF COMMAND and DESCENT ENGINE ARM signals from the S&C control assembly. It outputs ENGINE ON and ENGINE ARM to the descent engine.

**mm-02 text** (pass): What power does the DECA power supply receive from the EPS?

> The only passage that speaks to this is the DECA block diagram, which shows the DECA's d-c power supply taking plus and minus 15 volts from the EPS, passed on to the internal circuits of the DECA. The same diagram shows 115 V, 400 CPS power going to the gimbal drive actuators.

**mm-02 reading** (pass): What power does the DECA power supply receive from the EPS?

> The DECA power supply receives 115V, 400 CPS power from the EPS. It also receives +15- and -15-volt d-c power from the ATCA, and it sends 115V, 400 CPS on to the GDA.

**mm-02 multimodal** (pass): What power does the DECA power supply receive from the EPS?

> The DECA power supply receives 115V, 400 CPS power from the EPS. The same diagram shows the separate +28 VDC from the EPS going to the engine control logic block rather than the power supply.

**mm-03 text** (pass): At what rate does the abort sensor assembly's frequency divider receive pulses from the AEA?

> The frequency divider in the abort sensor assembly receives pulses from the AEA at 128 kpps.

**mm-03 reading** (pass): At what rate does the abort sensor assembly's frequency divider receive pulses from the AEA?

> The frequency divider in the abort sensor assembly receives a 128 KPPS signal from the AEA.

**mm-03 multimodal** (pass): At what rate does the abort sensor assembly's frequency divider receive pulses from the AEA?

> The frequency divider receives pulses from the AEA at 128 KPPS (kilopulses per second).

**mm-04 text** (pass): In the canted thrust selection logic, what thrust vector does the AEA assume when the APS discrete is APS OFF?

> When the APS discrete is APS OFF, the AEA assumes a noncanted thrust vector. The figure's labels show the AEA assuming a noncanted vector going to the steering logic in that case, and a canted vector in the steering equations when the APS discrete is on.

**mm-04 reading** (pass): In the canted thrust selection logic, what thrust vector does the AEA assume when the APS discrete is APS OFF?

> When the APS discrete is APS OFF, the AEA assumes a noncanted thrust vector. This is the case when address 411 holds +00000, which is the DPS or RCS selection. If the APS-on discrete is received, the AEA assumes the canted thrust direction whatever the selection.

**mm-04 multimodal** (pass): In the canted thrust selection logic, what thrust vector does the AEA assume when the APS discrete is APS OFF?

> When the APS discrete is APS OFF, the AEA assumes a noncanted thrust vector.

**mm-05 text** (fail): What is the beam angle gamma in the landing radar's beam configuration?

> The beam angle gamma appears to be 13° 59' 22". The figure text is garbled, so the Greek letters are hard to read. I matched gamma to this value by its position in the listed beam angles.

**mm-05 reading** (pass): What is the beam angle gamma in the landing radar's beam configuration?

> The figure's beam angle legend gives Γ (gamma) as 19° 45' 00".

**mm-05 multimodal** (pass): What is the beam angle gamma in the landing radar's beam configuration?

> The beam angle Γ (gamma) is 19° 45' 00" in the landing radar's beam configuration.

**mm-06 text** (fail): In the descent engine control schematic, which relay is labelled MANUAL DES ENG START?

_nothing shown: empty_

**mm-06 reading** (pass): In the descent engine control schematic, which relay is labelled MANUAL DES ENG START?

> Relay K7 is the one labelled MANUAL DES ENG START in the descent engine control schematic. It sits inside the Descent Engine Control Assembly.

**mm-06 multimodal** (pass): In the descent engine control schematic, which relay is labelled MANUAL DES ENG START?

> Relay K7 is the one labelled MANUAL DES ENG START in the descent engine control schematic.

**mm-07 text** (fail): In sheet 2 of the descent engine control schematic, which valve sits between the supercritical helium tank and the fuel/helium heat exchanger?

_nothing shown: empty_

**mm-07 reading** (pass): In sheet 2 of the descent engine control schematic, which valve sits between the supercritical helium tank and the fuel/helium heat exchanger?

> The SHe ISOL VLV (the supercritical helium isolation valve) sits there. On sheet 2, the SUPER CRITICAL HELIUM tank feeds the SHe ISOL VLV, and the supercritical helium then passes through the FUEL/ HELIUM HEAT EXCHANGER. The valve is controlled from RELAY BOX B.

**mm-07 multimodal** (pass): In sheet 2 of the descent engine control schematic, which valve sits between the supercritical helium tank and the fuel/helium heat exchanger?

> The valve between the supercritical helium tank and the fuel/helium heat exchanger is the SHe ISOL VLV (supercritical helium isolation valve). In the schematic, the supercritical helium tank feeds this valve, it is controlled from Relay Box B, and the helium then passes through the heat exchanger.

**mm-08 text** (pass): How many propellant shutoff pilot valves does sheet 2 of the descent engine control schematic show?

> The descent engine assembly has four solenoid-operated pilot valves, which open together to let actuation fuel open the propellant shutoff valves. Sheet 2 of the schematic carries the engine's valve and actuator isolation valve labels.

**mm-08 reading** (pass): How many propellant shutoff pilot valves does sheet 2 of the descent engine control schematic show?

> Sheet 2 of the descent engine control schematic shows 4 propellant shutoff pilot valves, labeled "PRPLNT SHUTOFF PILOT VLVS (4)".

**mm-08 multimodal** (pass): How many propellant shutoff pilot valves does sheet 2 of the descent engine control schematic show?

> Sheet 2 of 2 of the descent engine control schematic shows four propellant shutoff pilot valves, labeled "PRPLNT SHUTOFF PILOT VLVS (4)". The engine description also says the fuel line feeds four solenoid-operated pilot valves.

**mm-09 text** (fail): In the RCS helium pressure regulator assembly, what is at the outlet after the secondary regulator?

_nothing shown: empty_

**mm-09 reading** (pass): In the RCS helium pressure regulator assembly, what is at the outlet after the secondary regulator?

> At the outlet, after the secondary regulator, the helium leaves through a flow limiter.

**mm-09 multimodal** (pass): In the RCS helium pressure regulator assembly, what is at the outlet after the secondary regulator?

> A flow limiter sits at the outlet after the secondary regulator. The secondary regulator's regulated pressure (Pr) flows out through this flow limiter to the OUTLET on the right of the assembly.

**mm-10 text** (fail): In the RCS relief valve assembly, which part does the punch pierce, just downstream of the inlet?

_nothing shown: empty_

**mm-10 reading** (pass): In the RCS relief valve assembly, which part does the punch pierce, just downstream of the inlet?

> The punch pierces the burst disk, which sits just downstream of the inlet in the RCS relief valve assembly. The punch is a cone-shaped part located downstream of the burst disk.

**mm-10 multimodal** (pass): In the RCS relief valve assembly, which part does the punch pierce, just downstream of the inlet?

> The punch pierces the burst disk, which sits just downstream of the inlet in the RCS relief valve assembly. The punch is a cone-shaped part located downstream of the burst disk.

**mm-11 text** (pass): What burst disk rupture pressure do the notes on the ascent propulsion simplified functional flow diagram give?

> The notes on the ascent propulsion simplified functional flow diagram give a burst disk rupture pressure of 238 psia.

**mm-11 reading** (pass): What burst disk rupture pressure do the notes on the ascent propulsion simplified functional flow diagram give?

> The notes on the ascent propulsion simplified functional flow diagram give a burst disk rupture pressure of 238 psia.

**mm-11 multimodal** (pass): What burst disk rupture pressure do the notes on the ascent propulsion simplified functional flow diagram give?

> The notes on the ascent propulsion simplified functional flow diagram give a burst disk rupture pressure of 238 psia.

**mm-12 text** (fail): What filter rating is shown in the helium line below helium tank No. 2 in the ascent propulsion flow diagram?

> The ascent propulsion helium filters are rated at 5 microns nominal and 15 microns absolute. A filter in each helium flow path traps debris from the explosive valve.

**mm-12 reading** (pass): What filter rating is shown in the helium line below helium tank No. 2 in the ascent propulsion flow diagram?

> The helium line below helium tank No. 2 shows a 15 MICRONS ABS filter, placed after the explosive valve. This agrees with the performance table, which gives the helium filters an absolute filtration of 15 microns.

**mm-12 multimodal** (pass): What filter rating is shown in the helium line below helium tank No. 2 in the ascent propulsion flow diagram?

> The helium line below helium tank No. 2 has a filter marked "15 MICRONS ABS". The handbook's performance table gives the same figure as the absolute filtration for the helium filters, 15 microns.

**mm-13 text** (pass): What is the rendezvous radar transponder's radiated power?

> The rendezvous radar transponder's radiated power is 300 mw.

**mm-13 reading** (pass): What is the rendezvous radar transponder's radiated power?

> The rendezvous radar transponder's radiated power is 300 mw.

**mm-13 multimodal** (pass): What is the rendezvous radar transponder's radiated power?

> The rendezvous radar transponder's radiated power is 300 mw.

**mm-14 text** (pass): What is the landing radar's heater power consumption?

> The landing radar's heater power consumption is 44 watts dc at maximum.

**mm-14 reading** (pass): What is the landing radar's heater power consumption?

> The landing radar's heater power consumption is 44 watts dc at maximum.

**mm-14 multimodal** (pass): What is the landing radar's heater power consumption?

> The landing radar's heater power consumption is 44 watts dc (maximum).

**mm-15 text** (pass): What color is the LM's port docking light?

> The port docking light is aviation red. It is an incandescent light with a rated capacity of 0.15 candlepower minimum and a fixed brightness setting.

**mm-15 reading** (pass): What color is the LM's port docking light?

> The LM's port docking light is aviation red. It is an incandescent light with a fixed brightness of 0.15 candlepower minimum.

**mm-15 multimodal** (pass): What color is the LM's port docking light?

> The port docking light is aviation red.

**mm-16 text** (pass): How bright is the LM's tracking light?

> The LM's tracking light is rated at 9,000 effective beam candlepower. It is a gaseous discharge light with white color and a fixed brightness, so it cannot be adjusted.

**mm-16 reading** (pass): How bright is the LM's tracking light?

> The LM's tracking light is rated at 9,000 effective beam candlepower. It is a white gaseous discharge light with a fixed brightness setting.

**mm-16 multimodal** (pass): How bright is the LM's tracking light?

> The tracking light is rated at 9,000 effective beam candlepower. It is a white light, lit by gaseous discharge, and its brightness is fixed.

**mm-17 text** (pass): What color are the LUNAR CONTACT lights?

> The LUNAR CONTACT lights are blue. They are integral incandescent lights with a fixed brightness, set against a nonspecular gray background.

**mm-17 reading** (pass): What color are the LUNAR CONTACT lights?

> The LUNAR CONTACT lights are blue.

**mm-17 multimodal** (pass): What color are the LUNAR CONTACT lights?

> The LUNAR CONTACT lights are blue. They are lit by an integral incandescent method with a fixed brightness.

**mm-18 text** (pass): What does DSKY alarm code 01412 mean?

> DSKY alarm code 01412 means the descent ignition algorithm is nonconverging.

**mm-18 reading** (pass): What does DSKY alarm code 01412 mean?

> DSKY alarm code 01412 means the descent ignition algorithm is nonconverging.

**mm-18 multimodal** (pass): What does DSKY alarm code 01412 mean?

> DSKY alarm code 01412 means the descent ignition algorithm is nonconverging.

**mm-19 text** (pass): What is Rigel's code in the planet and star codes table?

> Rigel (Beta Orionis) has code 12 in the planet and star codes table.

**mm-19 reading** (pass): What is Rigel's code in the planet and star codes table?

> Rigel (Beta Orionis) has code 12 in the planet and star codes table.

**mm-19 multimodal** (pass): What is Rigel's code in the planet and star codes table?

> Rigel (Beta Orionis) has code 12 in the planet and star codes table.

**mm-20 text** (pass): What is the a-c circuit breaker's transient voltage recovery time?

> The a-c circuit breaker's transient voltage recovery time is 170 milliseconds.

**mm-20 reading** (pass): What is the a-c circuit breaker's transient voltage recovery time?

> The a-c circuit breaker's transient voltage recovery time is 170 milliseconds.

**mm-20 multimodal** (pass): What is the a-c circuit breaker's transient voltage recovery time?

> The a-c circuit breaker's transient voltage recovery time is 170 milliseconds.

**tx-01 text** (pass): Which DSKY verb selects the pulse mode of attitude control?

> Verb 76 selects the pulse mode, also called minimum impulse control. It is entered on the DSKY when the PGNS is in control and operating in the attitude hold mode.

**tx-01 reading** (pass): Which DSKY verb selects the pulse mode of attitude control?

> Verb 76 selects the pulse mode, which is minimum impulse control. It is entered on the DSKY when the PGNS is in control and operating in the attitude hold mode.

**tx-01 multimodal** (pass): Which DSKY verb selects the pulse mode of attitude control?

> Verb 76 selects the pulse mode, also called minimum impulse control. It is entered on the DSKY when the PGNS is in control and operating in the attitude hold mode.

**tx-02 text** (pass): In pulse mode, how many minimum impulses a second can be commanded at most?

> In pulse mode, minimum impulses can be commanded at a maximum rate of approximately five per second. Each impulse needs the ACA to move beyond 2.5° from the detent position, and it must be returned momentarily to detent between impulse commands.

**tx-02 reading** (pass): In pulse mode, how many minimum impulses a second can be commanded at most?

> The most that can be commanded is approximately five minimum impulses per second. This applies to pulse mode (minimum impulse control), where the LGC commands one minimum impulse burn for each ACA movement beyond 2.5° from detent. The ACA must be returned momentarily to the detent position between each impulse command.

**tx-02 multimodal** (pass): In pulse mode, how many minimum impulses a second can be commanded at most?

> The maximum rate at which minimum impulses can be commanded is approximately five per second. This applies to pulse mode, where the LGC commands one minimum impulse burn for each ACA movement beyond 2.5° from detent. The ACA must be returned briefly to the detent position between impulse commands.

**tx-03 text** (pass): How long before the fuel does the oxidizer reach the descent engine's injector?

> The oxidizer reaches the injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to create this lead. This prevents a fuel lead, which would cause rough engine starts.

**tx-03 reading** (pass): How long before the fuel does the oxidizer reach the descent engine's injector?

> The oxidizer reaches the injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to produce this lead. This prevents a fuel lead, which would cause rough engine starts.

**tx-03 multimodal** (pass): How long before the fuel does the oxidizer reach the descent engine's injector?

> The oxidizer reaches the descent engine's injector between 40 and 50 milliseconds before the fuel. Venturis at the two upstream fuel shutoff valves restrict the fuel flow to create this lead, which prevents a fuel lead that would cause rough engine starts.

**tx-04 text** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia. This happens if both regulators in the same flow path fail open.

**tx-04 reading** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia. This happens if both regulators in the same flow path fail open.

**tx-04 multimodal** (pass): Above what helium manifold pressure does the ASC HI REG caution light come on?

> The ASC HI REG caution light comes on when pressure in the helium manifold rises above 220 psia. This happens if both regulators in the same flow path fail open.

