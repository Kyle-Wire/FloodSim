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
