# EXP-2026-405: GPU outer stage ghost takes the edge cell's velocity under stageHead  (short proposal, T2-T3)

Model / component: FloodSim held water-level edge (stage ghosts), stageHead switch   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main (stageHead off by default)   Candidate branch/commit: claude/project-thread-f9f6rh   Flood type (FloodSim only): storm surge

1. **Question.** The EXP-403/404 verifier found that on a mirroring side (a wall side, or an outflow side whose edge
   cell moves inward, i.e. every surge edge while the sea comes in) the GPU kernel `primAt` gives the OUTER stage ghost
   the velocity of the second interior cell, while the CPU gives every stage ghost the edge cell's velocity. Does that
   difference move surge answers, and does a GPU fix limited to the stageHead path (flags bit 4) remove it without
   touching the off path? Kills "the outer ghost is harmless" if the CPU copy of the GPU rule moves levels by > 5 mm.
2. **Prediction.** Written before running. CPU fp64 with the GPU rule copied in (`benchmarks/surge/outer-ghost-bound.mjs`)
   vs the CPU rule, stageHead sandbox cases: switch off, edge level and pier stagnation differ by <= 2 mm at every held
   level (0.5, 1, 2 m); switch on, <= 1 cm at the fastest case (2 m) and <= 2 mm at the others; closed basin peak
   <= 2 mm either way. After the fix, the GPU suite `stagehead` section with the switch on matches the CPU edge and
   stagnation within 5 mm (was within 2 cm by its old pass line) and off stays bit-identical.
3. **Test.** T2: `node benchmarks/surge/outer-ghost-bound.mjs` (CPU, made-up cases, no data bucket). Fix: in
   `src/kernels.wgsl.js` stage branch, when flags bit 4 is set read u, v from the edge cell `U[jc*NX+ic]` instead of
   the mirrored `q`; off path unchanged. T3: `npm run test:gpu -- --only stagehead` on THE-COW (GPU, ~30 s), with the
   suite's GPU-vs-CPU limit tightened from 2 cm to 5 mm. CPU suites (`npm test` touched suites) must pass.
4. **Pass line.** T2: report the differences; the fix goes in either way (it only makes GPU = CPU), but if any
   switch-on difference exceeds 1 cm the EXP-403 Westport S7 GPU number is re-read as GPU-rule and noted. T3 PASS =
   GPU-on within 5 mm of CPU on edge and stagnation, head at edge within 1 cm of the held level, off bit-identical.
   Drop the fix (keep the GPU rule and document it) if the fixed GPU disagrees with the CPU MORE than before.
5. **Cost.** CPU ~1 min. GPU ~30 s (one suite section, needs approval via exp.py, coordinator). No T4 run.

## Result (append only, never edit the lines above)
