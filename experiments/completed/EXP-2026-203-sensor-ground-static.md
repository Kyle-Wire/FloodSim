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
### Result (12 Dec 2026, ~08:05Z; THE-COW diag/exp203-rows.json|csv, script diag/exp203/exp203.py)
All 10 sensors, cached 1 m buildFine ground (curb 0) and the solver's 2 m coarsen(); about a minute of CPU. Check: the 2 m
pocket at 60 m reach reproduces the replay's own spill depths (Linden 11.76, Bell 3.4, Wallabout 0.5 in).

| Sensor | H (FloodNet) | holds 1 m / 2 m (in) | listed point above lowest cell within 15 m, 1 m / 2 m (in) |
|---|---|---|---|
| Bell | 9.13 | 0 / 0 | 14.9 / 10.9 |
| Wallabout | 9.13 | 0 / 0 | 17.4 / 15.2 |
| Linden | 4.69 | 0 / 0 | 7.7 / 5.5 |
| Utica | 11.02 | 2.10 / 0 | 2.3 / 3.0 |
| E 108th | 1.81 | 0.36 / 0 | 4.7 / 6.6 |
| others (Ocean, Gun Hill, W 125th, 133rd, 51st) | | 0 / 0 | 7-40 |

**Pass line: H5 DROPPED for Bell and Wallabout** (gain 0 in at both; needs >= 5; Linden 0, < 2). The 2 m mean does not
erase a sensor pocket: at 8 of 10 sites the listed point is not in a pocket on either grid. It sits on a slope or raised
cell, with the nearest low 1-5 m away and 5-40 in lower.
**Forecast:** Bell +3 to +8 and Wallabout +3 to +10 missed (0 and 0); Linden ±2 held.
**What was learned.** For the sensor at Wallabout to read 18.1 in, water had to stand ~18 in above the listed point's
ground, i.e. ~33 in (1 m) above the lowest street cell within 15 m. In EXP-201/202 the model's water there peaked 3.6 in deep
with any drains, and 27.6 in only with drains off. Surface runoff in this catchment does not get there unless the drains stop
taking water, or give it back. That turns the too-dry question into H4: the real sewer was full or backing up (combined
sewer, outfall head, pipes smaller than the synthetic ones), which our pipes, starting empty and sized for a 10-yr design
storm, never do. H7 (listed position or datum off) remains the alternative.
**Next most informative step:** EXP-2026-204, sewer state at the too-dry sites on the same replay (real basins, pipes
restricted and/or a held downstream head), Linden as guard. Needs approval (CPU > 1 h).

### Correction (12 Dec 2026, ~08:30Z)
"Our pipes ... never do" in the reading above refers to the GPU model. EXP-201/202's replay had no pipes at all (see EXP-201's
correction); at Bell the GPU run's nearest nodes did surcharge. The H4 question stands and is sharper: test it on a replay that has pipes.
