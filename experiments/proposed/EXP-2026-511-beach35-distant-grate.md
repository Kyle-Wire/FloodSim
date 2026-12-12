# EXP-2026-511: Beach 35 St / Beach Channel Dr: is the one grate that failed EXP-509 (a) a build fault, and does it touch the sensor's drain path?  (short proposal, T0)

Model / component: FloodSim drainage build (real NYC drains, CR settings)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: the Edgemere CR build from EXP-509 (unchanged)   Candidate: none (inspection only)   Flood type: compound (H3 second box)

Written after EXP-509 and EXP-510 results and BEFORE anyone looks at the grate in question (tidal agreed 17:25Z; 509 stands as written).

1. **Question.** In EXP-509 Beach 35th passed (b) and (c) (J225 7 m from the sensor, open path to tide-stage outfall O341X, grate ground 1.14 vs 1.40; sill 1.65 vs 1.30) and failed (a) only because 1 of 446 real grates sits 0.61 m below its node, 236 m from the sensor. Is that grate a build fault, and is it on the sensor's drain path?
2. **Prediction.** It is a snap fault like J181 (the real grate landed in a pit, curb cut or wet edge, not at the basin's own ground): the mapped basin point's own lidar ground is within 0.5 m of its node. It sits on a different pipe tree from J225 -> O341X.
3. **Test.** T0, CPU, THE-COW, same build, no rebuild, no solver: for that grate report the mapped basin point's lidar ground, the snapped cell ground, the node invert/rim, what the snapped cell is (building, water mask, wet solver cell, curb, pit), and whether any pipe path joins it to J225's tree or to O341X; also its share of box inlet area.
4. **Pass line (fixed now).** Beach 35th is fit for H3 if EITHER (i) the drop is a snap fault (basin point ground within 0.5 m of the node) AND the grate is not on J225's pipe tree, in which case the fault is logged to the shared grate guard (ponding, FLD-E4) and the H3 runs at Beach 35th score only the sensor whose path does not pass through it; OR (ii) the drop is real ground (basin point itself ≥ 0.5 m below the node) AND the grate is not on J225's tree. It is NOT fit if the grate is on J225's tree, whatever the cause. No change to the CR gate items for any other box.
5. **Cost.** CPU ~10 min, no GPU. Caution carried forward, not part of this line: O341X is an app-placed shore outfall; the nearest city-mapped outfall (42 m) went unused. A T3 proposal for Beach 35th must report both.

## Result (append only, never edit the lines above)
