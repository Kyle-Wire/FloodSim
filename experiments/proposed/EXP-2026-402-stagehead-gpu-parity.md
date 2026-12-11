# EXP-2026-402: Does the held-edge fix (stageHead) do on the GPU what it does on the CPU?  (short proposal, T0-T3)

Model / component: FloodSim, water-level boundary (src/kernels.wgsl.js primAt, src/solver-cpu.js)   Owner (thread): "Improve storm surge flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: claude/project-thread-f9f6rh (stageHead from PR 65, e13503f)   Flood type (FloodSim only): Storm surge

1. **Question.** Stage 2 left 2.9 in of FloodSim's own transfer at sensor-edge marks, and EXP-2026-401 showed it is not
   mark noise. The largest clean part is Westport (+0.14 m: water inside above the sea level handed to the edge), which
   the CPU sandbox (FASTLOOP P6) traced to the edge handing the model the stage plus the velocity head; `stageHead`
   fixes it on the CPU. This decides whether the GPU kernel does the same. If GPU and CPU disagree, the fix is not
   ready for any real run and H-held-edge cannot be tested at Westport yet.
2. **Prediction.** `npm run test:gpu -- --only stagehead`: GPU and CPU interior levels with stageHead on agree within
   2 mm on the made-up inflow channel; with it off, GPU state is bit-identical to the champion; the overshoot drops from
   the CPU-measured value (P6 numbers) by the same amount on both. Nothing outside stage cells changes (T0 review, 11 Dec:
   the new code sits inside `if (STG[c] > 0.5 ...)` and behind flags bit 4).
3. **Test.** T3 (GPU against CPU parity), THE-COW, `npm run test:gpu -- --only stagehead` on this branch. Made-up case
   only, no real place, no observation.
4. **Pass line.** Pass = all three: |GPU - CPU| level <= 2 mm with stageHead on, off-path bit-identical, overshoot
   reduction within 10 % between GPU and CPU. Any miss = the fix goes back to the bench; no Westport run.
5. **Cost.** About 3 minutes of GPU (the section alone; probe 5 used ~3 min for four sections). Through wait_for_gpu
   with SPARC_EXP=FloodSim/EXP-2026-402 and a Live log Flood--surge-exp402.log. Cheaper test: done (CPU sandbox P6 and
   the T0 code review).

Not part of this experiment: the older bridge check BR-4 (still water 4.5e-6 vs 1e-6 m/s on the GPU) that stopped the
full suite on 11 Dec. T0 review: BR-4 sets no stage cells and leaves flags bit 4 off, so it runs none of the new code;
the failure predates this change and belongs to Core.

## Result (append only, never edit the lines above)
