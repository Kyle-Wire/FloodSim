# EXP-2026-203: does the 2 m ground erase the sensors' kerb-side pockets? Static check, 10 sensors  (short proposal, T0-T3)

Model / component: FloodSim, ground at the sensor (discretization)   Owner (thread): Improve street ponding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate: none (no solver run; ground analysis only)   Flood type: Street ponding

1. **Question.** EXP-201/202 left Bell and Wallabout dry at the sensor cell while water stands 8-12 m away, and their sensor
   dips hold only 3.4 / 0.5 in before spilling on the 2 m solver ground. Is that a 2 m artefact (H5: averaging 1 m cells
   removes gutters and kerb pockets) or the real 1 m ground (then H7, sensor position/datum)? Kills H5 at a site if 1 m
   holds no more than 2 m there.
2. **Prediction.** Water depth the sensor's own pocket holds before spilling (pool level reaching 15 m from the listed point),
   1 m lidar vs the solver's 2 m mean: Bell +3 to +8 in on 1 m, Wallabout +3 to +10 in, Linden within ±2 in (its dip is
   wide), the other 7 sensors mixed. Distance from the listed point to the nearest cell >= 3 in lower: 1 m < 2 m at Bell, Wallabout.
3. **Test.** T1, CPU static on THE-COW from the cached 1 m 3DEP ground already used by each build (no download), all 10 DEV
   sensors: pocket depth at 1 m and 2 m, its area, height of the listed point above the deepest cell within 15 m on each
   grid, set beside FloodNet's published low-point height H. No rain, no solver.
4. **Pass line.** H5 earns a 1 m replay proposal at Bell and Wallabout (later EXP) if BOTH hold >= 5 in more on 1 m than on
   2 m AND Linden changes < 2 in. If neither gains >= 2 in, H5 is dropped for them and the next step is sensor position
   and datum (H7).
5. **Cost.** Minutes of CPU, 0 GPU, no approval needed (< 1 h). Cheaper option: none; this is the cheapest test of H5.

## Result (append only, never edit the lines above)
