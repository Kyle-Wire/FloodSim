# EXP-2026-124: Sicklerville rising-steps rerun under the read-window frames rule (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner: Score the Sicklerville river test   Date: 16 Dec 2026   Status: Stopped
Champion commit: main 226a38b (PR 99 merged: osm_local fix, RT_STEP_ORDER)   Candidate: none   Flood type: river
Region: camden-nj (Great Egg Harbor near Sicklerville 01410784, DEV). Moves: Gate C/D of camden-nj.flood-river; the second site of
the EXP-120 consistency probe (Pennypack: median +1.43 m, in band80, out of band50).

1. **Question.** Is Sicklerville's median level error inside band80 [-0.359, +2.134] m? EXP-122-r2 settled but was not scored by the
   whole-run frames trigger. EXP-2026-123 registered a frames rule tied to the read windows (PASS on planted faults) before this run.
2. **Prediction (written first; no level has been compared with a measurement at this site).** (a) Hydraulics reproduce EXP-122-r2:
   both steps steady, outlet share 0.95-1.05, level rises with flow, books within 0.03 %, and each step's model level within 0.02 m
   of r2's (same commit, inputs and schedule; GPU fp32 differences only). (b) Frames pass the EXP-123 rule (gaps, if any, fall
   outside the read windows, as in r2). (c) Median e = model - observed +0.2 to +1.0 m (unchanged since EXP-120), inside band80
   and band50 [+0.24, +1.22]. Of the 7 direct measurements >= Q2/2 (3.5-14.6 m³/s), at least 5 readable (the two end points can fall
   just outside the gauge-flow range, as at Pennypack).
3. **Test.** EXP-122-r2 exactly: `c5/exp122/build.mjs --dx 2` (EXP-121's 6.92 M cell box, RT_BACKWATER_DS=3, RT_STEP_ORDER=rising:
   3.5 m³/s fill 10 h + hold 5 h, then 14.6 m³/s 10 h + 5 h; 30 h simulated) and `c5/exp122/run.mjs`, launched by
   `c6/exp124/exp124.sh` on THE-COW through CHI wait_for_gpu.sh + gpu_queue with SPARC_EXP=FloodSim/EXP-2026-124, a run id from
   tools/os runs.py, Live log Flood--<run id>.log. Checked by `c6/exp124/check.mjs` (exp122's check with only the frames rule
   swapped). Not-scored triggers otherwise unchanged (outlet 5 %, P2 rule, rises with flow, gauge walled, land cover, 429s, 0
   buildings). Scored ONCE by an independent verifier subagent with fresh code: linear in ln q between the two steps, no
   extrapolation; residual table + sidecar (DEV, group = site).
4. **Pass line.** As EXP-121/122: median inside band80 with >= 3 readable direct measurements -> the range is consistent at both
   northeast-1 probe sites. Outside -> not adopted for camden-nj without a new look; the report keeps the out-of-region label. Not
   settled, a trigger, or < 3 readable -> no verdict and Sicklerville is closed for this probe (no further rerun). Also reported:
   (a) model levels vs r2 (a reproducibility check, not part of the verdict).
5. **Cost.** EXP-122-r2 measured 1.07 GPU h on this schedule -> ~1.1 GPU h (0.9-1.3). Cap 1.5 GPU h (script stops at 5400 s and
   files a paused partial). Cheaper tests considered: rescoring EXP-122-r2 under the new rule (refused: the rule was written after
   its gaps were seen, so that would be a gate changed after a result); a 1-step run (one point, no interpolation). No CPU test left
   that reads a level.

## Result (append only, never edit the lines above)

**16 Dec 2026, STOPPED AT THE GPU CAP -> NOT SCORED, no verdict. 1.50 GPU h of 1.5 (5405 s).** Run FLOOD-CAM-20261216-0004, FloodSim-c6
at dba06e5 (checkpoint meta says "+dirty": package-lock.json from npm install only), outputs `c6/exp124/01410784/` (06f45f3, 43100e2
on bpie75). exp.py closed `stopped`; run manifest cancelled.
- Where it stopped: model time 19.1 of the 20 step hours (5 h at 3.5 + 15 h at 14.6 m³/s; the 22 h low fill runs before the step
  clock). Checkpoint kept at t = 66,332 s (`runs/_checkpoint` in the project; 110 MB). No check line, no frames answer, no level.
- Why: the fill was slower than in EXP-122-r2, 3817 s against 2453 s for the same 22 h (it used the whole settle extension again and
  is again "not settled at the 42 h cap", as in r2). Fill hours 10-15 took ~6 min each against ~2 min in r2 and in this run's
  hours 1-9 and 16-22 (run.log 12:19-12:53 local), so the GPU was slow or shared for ~35 min; the step part ran at r2's pace. The
  proposal's cost (1.07 h measured, cap 1.5) left 0.4 h of margin; the slow stretch took ~0.4 h.
- Script bug found by the runner: on the cap path `proj` was local to run1, so the paused record lost the project and checkpoint
  path (filled in by hand, 43100e2). The same bug is in `c5/exp122/exp122.sh`; fixed for the next script.
- Pass line item 4 closes Sicklerville after "not settled, a trigger, or < 3 readable". A cap stop is none of these (it says nothing
  about the model), so EXP-2026-125 reruns it once, from the start, with a cap that covers both measured speeds. If that also fails to
  finish or score, Sicklerville is closed for this probe.
