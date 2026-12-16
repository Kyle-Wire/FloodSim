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

### Result (12 Dec 2026 ~17:45Z, THE-COW via RC, CPU, no rebuild/solver; sparc-scratch\compound-probe\exp511\ exp511.json, exp511-map.png; no independent review)

**Verdict: FIT for H3 by branch (ii)**: the drop is real ground and the grate is not on J225's pipe tree.

| Low grate (manhole J318) | Result |
|---|---|
| lidar ground at the mapped basin point | 1.282 m (raw 3DEP the same) |
| snapped cell ground | 1.259 m, 1.9 m away |
| ground at its manhole | 1.869 m, 24 m from the basin |
| manhole minus basin point | 0.587 m (≥ 0.5 = real ground) |
| manhole invert / rim in the pipe model | -0.241 / 1.259 (rim set to its lowest grate) |
| snapped cell | open ground: no building, no mapped water, dry solver cell, nearest mapped water 347 m |
| pit or curb | not an isolated pit (lowest 1.24 within 10 m); curb not resolvable at 1 m |
| its pipe path | 399 m to O321X, off-site, flap gate |
| sensor's path (J225) | 253 m to O341X, open, tide stage; no shared pipes or manholes |
| share of box inlets | 1 of 446 grates (0.22 %); J318 serves 0.07 % of drained area |

Prediction half right: separate pipe tree as predicted, but not a snap fault (the snap lowered it only 2 cm), so nothing goes to the shared grate guard. RC's unchecked reading: the app tied this basin to a manhole on the higher adjacent road rather than its own lower street.

Carried into any Beach 35th run proposal: O341X is app-placed (nearest city-mapped outfall 42 m, unused); sensor position +0.099 m by tidal's anchor303 rule (flag at > 0.10).
