# EXP-2026-722: where stageEdge can act (tidal EXP-314 found no change in any cell)  (short proposal, T1-T2)

Model / component: GPU stage ghosts (`src/kernels.wgsl.js` primAt, flags bit 16)   Owner (thread): Fix shared FloodSim solver faults, cycle 12   Date: 2026-12-17   Status: Proposed
Champion commit: main (stageEdge off)   Candidate branch/commit: claude/project-thread-47ol78   Flood type: Core

1. **Question.** Tidal EXP-314 (Hamilton, sides closed, stageEdge off vs on) changed no cell's max depth and no ghost
   ratio. Is the branch dead on those cells, or can stageEdge only act under settings that run did not use?
   T1 reading of primAt (before any run): a stage ghost's INNER layer mirrors onto the edge cell, so it already carries
   the edge cell's velocity with or without the flag; only the OUTER layer changes (second interior cell -> edge cell).
   The outer layer enters the face flux only through the inner ghost's MUSCL slopes, and there (a) the velocity slopes
   are limited to zero because the inner ghost and the edge cell share the same velocity (minmod / van Leer of a zero
   one-sided slope), and (b) depth and level are the same `P.stage - z` in both layers. So with stageHead off and
   implicitFriction off the flag cannot change anything. It acts only through (i) stageHead (dz = un^2/2g taken from
   the outer layer's velocity) and (ii) implicitFriction in RK stage 1 (the flag also applies the predictor friction
   to the inner ghost), and only on wall or inward-outflow sides (open/outflow-outward sides copy the edge cell into
   both layers already). EXP-710's 1.012 / 3.10 GPU/CPU ghosts were measured with stageHead on (gpu-suite stepEnergy).
2. **Prediction.** On the gpu-suite weir scene (walled stage edge, 120 s) and the 45-degree scene: stageEdge off vs on
   BIT-IDENTICAL (h, hu, hv) with stageHead off + implicitFriction off; differs (max |dh| > 1e-6 m) with stageHead on,
   and with implicitFriction on. If plain (no stageHead, no friction) runs differ, the T1 reading is wrong.
3. **Test.** T2, cloud SwiftShader WebGPU (`tests/run-gpu-browser.mjs --only stageedge`, new suite section),
   synthetic scenes only (DEV, no data).
4. **Pass line.** The T1 reading holds if all four cells of {stageHead} x {implicitFriction} behave as predicted
   (identical only in the plain cell). Then EXP-314 is read as "not exercised" (the tidal run used neither setting),
   not as evidence about ghosts, and the flip question becomes: stageEdge matters only for runs with stageHead or
   thinFilm. If the plain cell differs: FAIL, the branch reading is wrong and the gap gets a direct cell dump.
5. **Cost.** Cloud CPU minutes (SwiftShader). No GPU, no THE-COW launch (so no run id). Standing approval 12 Dec (T2, DEV).

## Result (append only, never edit the lines above)
2026-12-17 ~03:20Z, branch claude/project-thread-47ol78, cloud SwiftShader WebGPU (`tests/run-gpu-browser.mjs --only stageedge`,
new suite section `stageEdgeReach`; `benchmarks/core/exp722/results.json`, `run.log`). **PASS.** Walled weir and
45-degree scenes, manning 0.03, 120 s: off vs on BIT-IDENTICAL with stageHead and implicitFriction both off; different
in the other three cells of each (weir max |dh| 2.6-6.1e-6 m; 45-degree corner 5e-7 m with friction only, 9.3e-4 m
with stageHead). So the branch is live, and acts only through stageHead's un^2/2g and thin-film friction, as the T1
reading said. Extra row (not in the pass line, my premise wrong): with the west side open the flag still acts,
because the stage cells' own south/north ghosts are walled corners that mirror; logged, not asserted.
Reading for tidal EXP-314: its summary fields record stageEdge on, sides closed and neither stageHead nor thinFilm,
so the flag could not move any cell. EXP-314 is "not exercised", not evidence about ghosts. Consequence for the
default-flip tally: stageEdge matters only for runs with stageHead or thinFilm on; an owner rerun only counts if it
used one of them (surge EXP-417 did use stageHead per the surge fast loop; check before counting SLR 614/compound 521).
