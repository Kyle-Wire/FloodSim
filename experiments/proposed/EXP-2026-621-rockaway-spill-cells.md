# EXP-2026-621: What holds the tide out of the Rockaway bay-side hollows on the 1 m map?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `nyc-ny`.   Champion: none   Flood type: sea-level rise

Background. EXP-616: six Rockaway bay-side FloodNet sensors flood 0.29-0.58 m below their 1 m land spill level, at a tide
0.1-0.2 m above their own ground. EXP-620: mapped catch basins do not explain it.

1. **Question.** For each of the six, trace the hollow (cells whose spill equals the sensor's S, connected to it) and its
   spill cells (rim cells at z = S next to lower-spill cells). What is the rim: a bulkhead or wall line 1-3 cells wide
   standing ≥ 0.3 m above the ground on both sides (where a gap or seepage under 1 m would carry the tide), or a broad
   rise (a road crown, a dune, a fill)? How far is it from the sensor?
2. **Prediction.** At ≥ 4 of 6 the spill cells lie on a narrow line (≤ 3 cells wide, ≥ 0.3 m proud of both sides) along the
   bay bulkhead, within 400 m of the sensor. Then the screen's wall is a structure the lidar sees but the tide gets past.
3. **Test.** T0, cloud CPU, on EXP-616's saved 1 m z / f mosaic. Bucket: DEV.
4. **Pass line.** PASS (narrow structure) if ≥ 4 of 6 rims are narrow lines as defined; then clause 1 gets a "behind a
   bulkhead or wall: the tide may get past; bathtub at the ground is the upper bound" class, scored on 616's sensors
   (bathtub there: 5 of 6 within 0.17 m). FAIL if ≤ 2: look at the water table instead.
5. **Cost.** Minutes. Standing approval (rule 9).

## Result (append only, never edit the lines above)
16 Dec 2026 ~18:45Z, cloud CPU, `benchmarks/slr/northeast/exp621_spill_cells.py` -> `results/exp621-result.json`,
chart `results/exp621-rockaway-spill-cells.png`. **FAIL (0 of 6 narrow).** The prediction was wrong in kind: the six
hollows are the street grids themselves (0.007-0.11 km²), and their 1 m spill cells are broad street rises 40-315 m
inland of the sensors, not a bulkhead line on the bay. The bay edge stands higher than the streets' own exit. So no
over-land path, however fine, reaches these streets at the tide that floods them (1.0-1.2 m at Sandy Hook): the water
comes from below, through pipes (storm drains or sewers to the bay) or the sand's water table. EXP-620 shows that basin
counts are not the marker; pipe connection to tidal water is not in open data (outfalls within 500 m: 3-11).
Re-reading 616 with that in mind (post hoc, DEV, so a candidate, not a result): at all 12 non-creek primary sensors the
measured onset lies between the two predictors, bathtub ground ≤ z0 ≤ 1 m spill (within 0.03 m at Hamilton Beach's
lower edge): the land spill is an upper bound on the tide a street needs, its own ground a lower bound. That suggests
clause 1 should show unconnected low ground as a range class ("may flood from below, through drains or the ground,
once the tide is above it; not reached over land") instead of "never shown". Its cost on the 172 never-wet sensors:
bathtub calls 6 of them (3.5 %) vs the screen's 2. Needs a check on sensors not used to find it.
