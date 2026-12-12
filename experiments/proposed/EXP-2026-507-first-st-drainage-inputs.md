# EXP-2026-507: why real grates drain the 1st St hollow dry, inputs first  (short proposal, T0)

Model / component: FloodSim drainage inputs (real NYC grates, network type)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: CI; run read: CR (EXP-506, saved outputs only, no new run)   Candidate: none   Flood type: compound

1. **Question.** In CR, two real grates 3 m and 7 m from the 1st St sensor took ~1,650 m³ and left the hollow at 0.1 in; the sensor read 8.5 in (water level ~1.61 m, above the 1.40 m tide), so the real hollow held rain its drains did not take. Is that an input the model sets (sewer type: the city data marks the area combined while CR ran separate storm sewers; grate clogging/open fraction; pipe size; outfall level) rather than missing physics? Kills "inputs explain it" if every input at its stated range still drains the hollow below 4 in.
2. **Prediction.** 1st St lies in a combined-sewer area per the DEP MS4 map (src/nyc-ms4.js), so its basins drain to a combined sewer and regulator with limited capacity, not straight to a shore outfall; and/or the two grates' CR capture (~1,650 m³ over the rain) exceeds a HEC-22 capacity with 50 % clogging by > 2x. Expected: at least one of those is true.
3. **Test.** T0 static, CPU, DEV, from CR's saved build and outputs on THE-COW: (a) is the 1st St sensor and each of its two grates inside a DEP MS4 (separate) drainage area polygon; what does src/utilities.js/network-real say the area is; (b) each grate's captured volume and peak rate vs its HEC-22 sag-inlet capacity at the hollow depth (open fraction 1.0 and 0.5); (c) each grate's pipe path, pipe sizes and outlet (type, invert, stage at the rain peak); (d) the hollow's volume to the 1.61 m level vs its contributing rain. Table + small map.
4. **Pass line.** "Inputs first" if (a) shows combined area OR (b) shows capture > 2x the clogged capacity, with (d) confirming the hollow could hold the measured level with those grates blocked. Otherwise "structure remains" (a grate/pipe physics question) and this goes to ponding (owner of inlet capture).
5. **Cost.** CPU < 20 min, no solver, no GPU. Cheaper test: none (needs the saved build).

## Result (append only, never edit the lines above)
