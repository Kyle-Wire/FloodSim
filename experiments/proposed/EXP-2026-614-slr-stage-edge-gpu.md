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
