# EXP-2026-710: GPU stage-edge ghosts take the edge cell's velocity, as the CPU  (short proposal, T2)

Model / component: GPU solver, water-level (stage) boundary   Owner (thread): Core cycle 4   Date: 2026-12-16   Status: Proposed
Champion commit: fsgkde a667239   Candidate: claude/project-thread-uuzfjw, option `stageEdge` (GPU only, off by default)
Flood type: shared (tidal, surge, sea-level rise and compound runs that hold a stage on a wall-bounded edge)

Disclosure: found while running EXP-707 A3 (written up there); the fix was tried once on the 45-degree scene
(`--only sediag`, GPU = CPU to 4 digits) before this was written, so that scene is spent for it.
1. **Question.** Does the GPU's stage boundary differ from the CPU reference only through the outer ghost layer's
   velocity (mirrored from the second interior cell on a 'wall' edge, kernels.wgsl.js primAt), and does taking the edge
   cell's velocity in both layers (CPU stageGhosts) close the gap everywhere else?
2. **Prediction.** With `stageEdge` on: the 1D step-weir cases GPU/CPU 0.999-1.001 (H 0.2 / dz 0.1 was 1.0115 off),
   the 45-degree scene to 0.1 %; absent vs false bit-identical; the rest of the GPU suite unchanged (its cases with
   stage cells are the stage-head and bridge-channel ones; stage head passes either way). Real-run effect: only cells
   within ~2 cells of a stage edge on a wall-bounded side, larger where inflow is fast or the edge is a corner.
3. **Test.** T2, cloud SwiftShader WebGPU: the A5 rerun of `--only stepenergy` (GPU with stageEdge), then the whole GPU
   suite. A real-GPU `npm run test:gpu` on THE-COW repeats it when the GPU is free.
4. **Pass line.** A5's line holds with stageEdge; absent vs false identical; the whole suite passes. Any miss = FAIL. If it
   fails, drop the edge-cell explanation and compare the two ghost fills cell by cell.
5. **Cost.** ~10 min (section) + whole suite (SwiftShader, est. 30-90 min), CPU only. No GPU.
Decision for after: stageEdge stays OFF until the tidal, surge, sea-level and compound owners each rerun one saved case on
the GPU with it (their numbers move near stage edges); then a default flip is Kyle's call.

## Result (append only, never edit the lines above)
16 Dec 2026 ~02:50Z, section part (A5 of EXP-707): **PASS** for the section: with stageEdge the 1D step-weir off rows
are GPU/CPU 0.9997-1.0000 (H 0.2 / dz 0.1: 1.0115 -> 1.0000) and the 45-degree scene 3.10 -> 0.9997; stageEdge absent vs
false bit-identical. Whole-suite part below.
Whole-suite part: **not met as written.** The whole GPU suite on SwiftShader got through dam breaks and sheet flow
(GPU/CPU 1.0000) and then sat over 40 min in the 2 h bridge channel; stopped. Run instead after the reviewer fixes:
`--only stepenergy` (A5 numbers again, PASS, 453 s), `--only stagehead` (GPU = CPU, off identical, PASS), sheet flow
(PASS in the stopped run). The whole suite is owed on THE-COW's GPU (`npm run test:gpu`) before any default moves.
