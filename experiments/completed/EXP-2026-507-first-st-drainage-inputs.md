# EXP-2026-507: why real grates drain the 1st St hollow dry, inputs first  (short proposal, T0)

Model / component: FloodSim drainage inputs (real NYC grates, network type)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: CI; run read: CR (EXP-506, saved outputs only, no new run)   Candidate: none   Flood type: compound

1. **Question.** In CR, two real grates 3 m and 7 m from the 1st St sensor took ~1,650 m³ and left the hollow at 0.1 in; the sensor read 8.5 in (water level ~1.61 m, above the 1.40 m tide), so the real hollow held rain its drains did not take. Is that an input the model sets (sewer type: the city data marks the area combined while CR ran separate storm sewers; grate clogging/open fraction; pipe size; outfall level) rather than missing physics? Kills "inputs explain it" if every input at its stated range still drains the hollow below 4 in.
2. **Prediction.** 1st St lies in a combined-sewer area per the DEP MS4 map (src/nyc-ms4.js), so its basins drain to a combined sewer and regulator with limited capacity, not straight to a shore outfall; and/or the two grates' CR capture (~1,650 m³ over the rain) exceeds a HEC-22 capacity with 50 % clogging by > 2x. Expected: at least one of those is true.
3. **Test.** T0 static, CPU, DEV, from CR's saved build and outputs on THE-COW: (a) is the 1st St sensor and each of its two grates inside a DEP MS4 (separate) drainage area polygon; what does src/utilities.js/network-real say the area is; (b) each grate's captured volume and peak rate vs its HEC-22 sag-inlet capacity at the hollow depth (open fraction 1.0 and 0.5); (c) each grate's pipe path, pipe sizes and outlet (type, invert, stage at the rain peak); (d) the hollow's volume to the 1.61 m level vs its contributing rain. Table + small map.
4. **Pass line.** "Inputs first" if (a) shows combined area OR (b) shows capture > 2x the clogged capacity, with (d) confirming the hollow could hold the measured level with those grates blocked. Otherwise "structure remains" (a grate/pipe physics question) and this goes to ponding (owner of inlet capture).
5. **Cost.** CPU < 20 min, no solver, no GPU. Cheaper test: none (needs the saved build).

## Result (append only, never edit the lines above)
12 Dec 2026 (CPU, THE-COW, CR saved build/outputs; sparc-scratch\compound-probe\exp507\; not independently checked). By the written line: STRUCTURE REMAINS (not "inputs first"):
- (a) The sensor and its three nearest grates lie 129-139 m outside the DEP separate-sewer (MS4) polygons, so the map rule says combined; but the five nearest mapped outfalls (>= 173 m) are DIRECT to Hawtree Basin. Not proven either way. CR ran separate, with its pipe going straight to the canal.
- (b) Peak grate intake 0.05-0.06 m³/s, <= 0.58 of HEC-22 sag capacity at 50 % open: not over capacity.
- (c) 29 m of 0.9 m pipe to model outfall O141X (invert -1.69, open to the tide, no gate; not on the city map). Bay 1.07-1.34 m in the heaviest rain hour, 1.40 at the peak.
- (d) On model ground the hollow spills to the canal at ~1.40 m (holds ~460 m³ to there); ~1,900 m³ of rain fell on its 2.4 ha before the peak, so it fills to the spill. It cannot reach the 1.61 m implied by the scoring cell.
- Key finding: "1st St dry" is true only at the scoring cell. That cell is at 1.397 m; the two grates 3 m and 7 m away sit at 0.99/0.97 m, and CR's water there was 15-17 in deep (level 1.40). Net grate capture ~1,080 m³ (1,650 in, 570 back up).
- FloodNet metadata (kb2e-tjy3, field lowest_point_height_delta_inches = the surface under the sensor minus the local low point): 1st St/104th St 11.89 in (0.30 m). With the model's local low 0.97 m, the sensor surface would be ~1.27 m, not 1.397, and the measured 8.5 in means a level ~1.49 m (Inwood's 1.50 peak, not Rockaway's 1.40). So the miss is first a scoring-location input (where the sensor's surface is), not drains.
Next: EXP-508 (T0): the sensor surface from local low + FloodNet delta, checked against sensors with known good positions before it is used to score anything.
Note (12 Dec): the sensor-surface check is owned by tidal as FloodSim/EXP-2026-303 (no compound EXP-508 registered).
