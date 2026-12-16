# EXP-2026-709: rating-run tool gaps from river EXP-114 (side loss per step, hidden land-cover warning)  (short proposal, T0)

Model / component: FloodSim rating checks (benchmarks/rating)   Owner (thread): Core cycle 4   Date: 2026-12-16   Status: Proposed
Champion commit: fsgkde a667239   Candidate branch/commit: claude/project-thread-uuzfjw   Flood type: river (tooling, Core)

Disclosure: written in the same sitting as the change, before any run file was scored with it; nothing here reads a
level or changes a verdict, so no outcome could steer it.
1. **Question.** River EXP-114 (PR 84) found: (1) `steady` never compares the outlet with the inflow, so a run losing 30 %
   out of its box sides read steady; (2) edge counts come from max_depth over the whole run, not per step; (5) the dry-run
   and queue runners filter "Land cover unavailable, using urban defaults" out of the log they print. Can the scorer flag
   (1) per step without changing any registered rule, and do the runners print (5)?
2. **Prediction.** `score.mjs` reports each step's `outletShare` (outlet section flow / inflow over the hold's last
   10 min) and `sideLoss.steps` (steady-level steps under 0.95): EXP-114's PA 01452000 steps 478.6 and 376.6 would be
   flagged (0.70, 0.82), 174.4 not (1.00), WV 255.7 not (0.98). This also answers (2) per step for flow, though not for
   depth at the edge cells. `steady`, every row and verdict stay byte-identical. Runners print the land-cover line.
3. **Test.** T0, synthetic runs in `tests/run-rating-tests.mjs` (outlet share 1 and 0.7, no outlet section), whole
   rating suite; no real run is read here (the river owner rescans saved EXP-114 runs with it).
4. **Pass line.** Share 1 flags nothing; share 0.7 flags every steady step at 0.70 +- 0.002; rows and `steady` identical
   between the two; a run with no outlet section says so; every older rating test passes. Any miss = FAIL.
5. **Cost.** Seconds of CPU. Not done here: per-step edge depth needs the app to save per-step maxima (larger change,
   left open); (3) buildings 0 in PA's json vs 5,533 in its log and (6) RT_STEPS vs SHA256SUMS live on river's branch.

## Result (append only, never edit the lines above)
16 Dec 2026 ~02:20Z, cloud CPU: **PASS.** `node tests/run-rating-tests.mjs`: all rating tests pass, the four new side-loss
checks included (share 1: no flags, share ~1.000; share 0.7: all 7 steps flagged at 0.700; `steady` and rows identical;
no outlet section -> "no outlet section recorded"). `run-queue.mjs`, `rt3/run-dry.mjs` and `c1/rehearse/run-queue.mjs`
now print log lines with "unavailable" or "defaults". `rt3/p2.mjs` carries `outletShare` per step. Next: the river owner
reruns `score.mjs` / `p2.mjs` on EXP-114's saved runs (predicted flags above); per-step edge depth stays open.

## Note (16 Dec 2026, Core cycle 5): rt2/score.mjs reports outletShare too
River's report: `rt3/p2.mjs` scores with `rt2/score.mjs`, which had no `outletShare`, so P2's field came out empty. Added
there as a reported field (outlet flow / step inflow, 4 decimals), as in `rating/score.mjs`; no steady test, row or
verdict changes (tests/run-rating-tests.mjs: 2 new checks, all pass). River's EXP-120 computes its own share and is not affected.
