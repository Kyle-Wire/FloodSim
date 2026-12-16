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
12 Dec 2026, candidate = proposal commit on claude/project-thread-f9f6rh, `node benchmarks/surge/outer-ghost-bound.mjs`
(1.8 min CPU; rows in benchmarks/surge/results/outer-ghost-bound.json).

| case | stageHead | edge level, CPU rule vs GPU rule | pier stagnation / basin peak |
|---|---|---|---|
| through-flow, held 0.5 / 1 / 2 m (2.2-3.1 m/s at the edge) | off | 0.4988 / 0.9988 / 1.9989 m, difference < 0.05 mm | 0.6253 / 1.1800 / 2.2883 m, < 0.05 mm |
| same | on | 0.2519 / 0.6889 / 1.5661 m, < 0.05 mm | 0.3512 / 0.8362 / 1.8088 m, < 0.05 mm |
| closed basin, 1 -> 3 m tide | off / on | | 3.0078 / 3.0034 m, < 0.05 mm |

The copy was live (checked: it rewrote 39,024 outer ghosts in a 200 s run, where the second interior cell's speed
differed from the edge cell's by up to 1.35 m/s). It changes nothing because of the reconstruction, on both solvers:
the inner ghost carries the edge cell's own velocity, so the velocity slope in the inner ghost is lim(u_in - u_out, 0)
= 0 for minmod and van Leer alike (kernels.wgsl.js `lim`, solver-cpu.js `minmod`/`vanleer`), and with the switch off
both ghosts hold the same level, so their depth and level slopes are 0 too. The outer ghost's velocity never reaches
the face flux. With the switch on it can enter only through the small level difference between the two ghosts, which
this case puts below 0.05 mm.

**Pass line:** met (every difference far under 1 cm; forecast <= 2 mm / <= 1 cm held). **Amendment to step 3/4,
written after the T2 result:** the proposal said the kernel fix "goes in either way". Dropped: with the outer ghost
shown unable to reach the flux, editing the production kernel would cost a GPU check for no change in any answer,
and the CPU/GPU difference is now documented and bounded instead. No GPU time used, no approval needed. The
verifier's outer-ghost caveat on EXP-403/404 is closed; the Westport S7 GPU numbers stand as they are.

**Next most informative step:** the Keyport creek no-change pair (NJ-1348--1857, S5 vs S8), the last site P6 named,
then pin and the Michael marks split.
