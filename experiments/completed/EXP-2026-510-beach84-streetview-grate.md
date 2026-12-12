# EXP-2026-510: Beach 84 St: does the grate seen in Street View give the tide a pipe path into the pocket?  (short proposal, T0 then T2)

Model / component: FloodSim drainage build (real NYC drains + one evidenced grate)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: beach84 CR-settings build from EXP-508 (no grate within 50 m)   Candidate: same build + one grate at the Street View location   Flood type: compound (H3 box)

**Evidence (outside, logged before use).** Google Street View, 2022 imagery (year from the watermark), Beach 84th St looking north: a rectangular curb grate in the roadway at the east curb, just short of the dead end by the block wall. Found by Kyle, 12 Dec 2026 (screenshot relayed to this thread). It is not in the city basin map (2w2g-fk3i). What it drains into is NOT seen: the pipe link to manhole J98 (city map, tide-connected to shore outfall O98X, invert -2.40) is an inference from the nearest sewer, stated as such.

1. **Question.** EXP-508 failed item (b) only because no grate sat within 50 m of the sensor. With the observed grate placed and linked to the nearest real sewer, does the pocket get an open pipe path to tide water, so beach84 can come back into H3?
2. **Prediction (written before placing it).** The grate lands on pocket ground ~1.05-1.20 m (pocket low, below the 1.57 m land sill), within ~40 m of the sensor and of J98; J98 reaches O98X with tide stage, so tides from ~1.10 m (observed onset 1.08-1.12 m, Inwood scale) back up through it before any land path opens. T2 (pipe only, no 2D solver, Inwood tide 27-30 Sep 2023): water rises out of the grate on the tides the sensor logged (five floods 27-30 Sep), and not on tides below ~1.05 m.
3. **Test.** T0, CPU, THE-COW, beach84 build (FloodSim-cr508 worktree, CR settings): find the dead end and east curb of Beach 84th St in the build, place one grate there as a drawn real inlet linked to J98 (no other change), rebuild the network, report grate cell ground, distance to sensor and J98, link length/slope, outlet chain to O98X (type, invert, tide stage), the land sill, and the CR gate items. Only if T0 passes: T2 sandbox, SWMM network alone with the Inwood stage at O98X and the grate as an open node, report when and how high water stands at the grate vs the sensor's logged floods.
4. **Pass line.** T0 passes if (a) CR gate items pass, (b) the placed grate is within 50 m of the sensor, links to a tide-feeling outfall, and its ground is below onset + 0.10 m (≤ 1.22 m), (c) land sill ≥ onset + 0.3 m (1.57 vs ~1.10: met in 508). T2 passes if the grate overflows on ≥ 4 of the 5 logged flood tides and on none of the tides that peaked below 1.05 m. Fail on either: beach84 stays out of H3, and the grate stays a documented local fact only.
5. **Cost.** T0 CPU ~20 min; T2 CPU ~15 min; no GPU. Any 2D run on beach84 needs its own T3 proposal and coordinator approval.

Rule: the grate is added only because outside evidence shows it. It goes into the build as a labelled, source-tagged input (not default, not in reports), and the J98 link stays marked inferred until a second source (city sewer map, DEP record) confirms it.

## A1 (12 Dec 2026, 17:20Z, before T0 reports; tidal's review)
- Grate ground comes from the build's lidar ground at the placed cell, and the grate gets the standard real-inlet type and coefficients. Neither is tuned to the sensor; both values are written into this file before T2 runs.
- Source recorded as "field observation by Kyle (street imagery, 2022)". The imagery itself is not stored or shipped; only open data enters the build.
- T2 scores Beach 84 St (1) only: Beach 84 St (2) was installed Oct 2025 and did not exist in Sep 2023. Print the level-vs-time at the grate beside sensor 1's five logged floods.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~17:35Z, THE-COW via RC, CPU, no solver; sparc-scratch\compound-probe\exp510\ t0.json, exp510-map.png; no independent review)

**Verdict: T0 FAILS (b) on two counts; T2 not run. Beach 84 St stays out of H3 by the written line.**

| T0 item | Result |
|---|---|
| (a) CR gate items | PASS, all clear |
| (b) within 50 m of the sensor | FAIL: 75.5 m from Beach 84 St (1) |
| (b) grate ground ≤ 1.22 m | FAIL by 1.6 cm: 1.236 m (build lidar at the placed cell) |
| (b) tide-feeling outfall | PASS: J98, then 30 m of 0.9 m pipe to O98X (shore outfall, -2.40, tide stage, no gate) |
| (c) land sill ≥ onset + 0.3 | PASS: 1.57 vs 1.12 |

- Placement (rule fixed before building): east edge of the road in the city open pavement map, 3 m short of the mapped dead end, 0.3 m into the road. Placed from the written description. To come within 50 m it would have to be ~29 m short of the dead end, so placement cannot change the distance verdict; the 1.6 cm ground miss could change with the exact spot.
- Inlet settings: the standard real-basin settings, nothing tuned (A1). Link to J98 3.6 m, inferred; the app attaches a grate straight to its manhole (no side pipe or slope).
- Prediction error: "~40 m from the sensor" was the distance to Beach 84 St (2) (38 m), which did not exist in Sep 2023; sensor (1) is 75.5 m away. My mistake in writing the prediction.
- Side effect: drainage areas re-split, one pipe elsewhere (J93-J91) grew 525 -> 600 mm and seven nodes on that line dropped 7.5 cm.
- App limit: drawing one inlet in the app replaces every city basin; RC added this grate to the city list with a temporary local patch (removed afterwards).
- Note for later (not a change to this line): the grate opens into the same hollow as sensor (1), so "drains the sensor's hollow" may be the better test than "within 50 m". Any such rule needs its own proposal written before use.
