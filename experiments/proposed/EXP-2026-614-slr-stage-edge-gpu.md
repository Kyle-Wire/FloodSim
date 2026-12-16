# EXP-2026-614: Does the GPU tide edge on a walled box match the CPU, with and without `stageEdge`?  (short proposal, T2)

Model / component: FloodSim GPU solver, stage (tide) edge cells beside walls (`stageEdge`, Core EXP-2026-710/715)   Owner (thread): "Improve sea-level rise flooding for Northeast reports" (cycle 5)   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: none (made-up boxes; feeds every tide-on-land run, northeast-1 first). Capability moved: `<region>.flood-slr` Gate D (model T2).   Champion: GPU solver as on main (`stageEdge` off by default)   Flood type: sea-level rise

Background. Core found the GPU's stage ghosts on a wall edge copied the second interior cell's velocity (up to 3.1× GPU/CPU
at a corner, EXP-710); `stageEdge` makes them the edge cell's, as the CPU does, and passed on real hardware (EXP-715,
PR 105). Flipping it on by default waits on one rerun from each tide owner (tidal, surge, sea level). Sea level's tide-on-
land cases are exactly a stage edge between walls: the EXP-602 lip boxes (a lake on the west column of a 3-cell channel,
walls north and south) and the EXP-600 plain (the tide in ONE east-edge cell of a walled edge). Neither has been run on
the GPU.

1. **Question.** On the GPU (Chromium WebGPU on SwiftShader, fp32, real WGSL; cloud CPU), with `stageEdge` off and on,
   how close is (a) the steady discharge over the lip (crests S and L, heads 0.02, 0.05, 0.1, 0.2 m, dx 1 m) and (b) the
   water stored on the EXP-600 plain after 1 h (no drains, tide 1.50 m in one edge cell) to the CPU solver (fp64) on the
   same scene and options? Script `benchmarks/slr/sandbox/stage-edge-gpu.mjs` (Playwright + a page that imports
   `src/solver-gpu.js` and `src/solver-cpu.js`; no engine code changed).
2. **Prediction (written before any run).** `stageEdge` on: GPU/CPU within 1 % on every lip row and within 2 % on the
   plain's stored volume. `stageEdge` off: at least one lip row off by more than 2 % (largest at the smallest head, where the
   wall corner matters most) and the plain off by 5-50 % (one stage cell, both of its sides walls). Books (surface mass
   balance) within 1e-5 on the GPU either way.
3. **Test.** T2, cloud CPU (SwiftShader), estimate 20-50 min. The page first runs a lake at rest with a stage edge (H
   0.1 m over a flat bed, walls on three sides, 300 s): |u| < 1e-4 m/s with `stageEdge` on, else the harness is not
   trusted. Bucket: none (made-up scenes, no observations).
4. **Pass line.** PASS if `stageEdge` on meets 1 % (lip) and 2 % (plain) on every row. Then sea level's rerun supports the
   default flip (Core and Kyle decide it). If on fails, FAIL: the rows go to Core with the scenes. Off rows are reported,
   not judged.
5. **Cost.** < 1 h cloud CPU, 0 real GPU. Standing approval (rule 9: T0-T2, CPU, < 1 h, DEV-equivalent made-up scenes);
   proposal pushed before the run. No run id (cloud container; the catalog is on THE-COW).

## Result (append only, never edit the lines above)
16 Dec 2026, cloud CPU, Chromium WebGPU on SwiftShader ("google swiftshader", real WGSL, fp32), T = 3600 s per case,
54 min. Results `results/exp614-2026-12-16T17-42-30-840Z.json` (under `benchmarks/slr/sandbox/`). Harness check: lake at rest against the stage
edge, max |u| = 0 on and off (pass). Added before the full run and reported, not judged: three rows with `stageHead`
(the surge option, where Core saw `stageEdge` matter), which also show the flag reaches the kernel (off ≠ on in the
6th digit).

| case | GPU/CPU, stageEdge off | on | GPU books off / on |
|---|---|---|---|
| lip S (3 m crest), H 0.02 / 0.05 / 0.1 / 0.2 m | 1.0000 / 1.0000 / 1.0000 / 1.0000 | same | 1.9e-6 / -4.8e-6 / 7.6e-6 / -1.0e-6 |
| lip L (60 m crest), H 0.02 / 0.05 / 0.1 / 0.2 m | 1.0000 / 1.0000 / 1.0000 / 1.0000 | same | 2.7e-6 / -2.4e-6 / 8.8e-7 / -2.7e-6 |
| plain, tide in one walled edge cell, stored volume at 1 h (2,171 m³) | 1.0000 | 1.0000 | 4.8e-7 |
| + stageHead: lip S H 0.05 / 0.2 | 1.00002 / 1.00008 | 1.00001 / 1.00000 | 9.4e-6 / 1.5e-5 (H 0.2) |
| + stageHead: plain | 1.0000 | 1.0000 | 1.0e-5 |

**PASS**: with `stageEdge` on every row is within 0.01 % of the CPU (lines 1 % and 2 %). The prediction for off was
wrong: off is as good as on here (largest gap 0.008 %, with stageHead). In these boxes the edge cell and the second
interior cell move together (a lake feeding a lip, a single inflow cell), so the mirrored ghost carries the same
velocity; Core's 1.2 % and 3.1× gaps came from a step right at the edge and a corner jet. Books: 1.5e-5 on one stageHead
row, above the 1e-5 predicted (FLD-E2 family, GPU only; the CPU closes to ~1e-12).
For Core and Kyle: sea level's stageEdge rerun is done. It changes nothing on sea level's tide-on-land boxes, so it
neither helps nor blocks the default flip from this side.
