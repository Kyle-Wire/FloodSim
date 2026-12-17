# EXP-2026-133: Sicklerville scored with the sized fill (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner (thread): Get Philadelphia river flooding to its exam (pin C)   Date: 17 Dec 2026   Status: Approved (coordinator, cap 1.0 GPU h, CHI main 082f50c, 17 Dec 06:53Z; one run only)
Champion commit: main 903cec0 (+ PR 126 tools)   Candidate: none (fillK=sized cleared by EXP-131 A1; a run setting, not a model change)
Flood type: river. Region: camden-nj (Great Egg Harbor at Sicklerville 01410784, DEV).

1. **Question.** EXP-2026-122/124/125's question, unchanged: is Sicklerville's median level error inside band80 [-0.359, +2.134] m?
   Never scored: 124 and 125 stopped at their caps in the K 64 fill. With Pennypack (EXP-120: +1.43 m, inside band80) a score inside
   band80 gives pin C's exit line, >= 2 in-region gauges scored inside the band. Reopens Sicklerville, closed for the old probe
   (EXP-125 item 4), as a new experiment under pin C.
2. **Prediction (unchanged from EXP-124, written before any level was compared).** Both steps steady, outlet share 0.95-1.05, levels
   within 0.02 m of EXP-122-r2's, frames pass the EXP-123 rule, median e +0.2 to +1.0 m (inside band80 and band50), >= 5 of 7
   readable. Cost: ~1,900 s.
3. **Test.** EXP-125's set-up (`c6/exp125/exp125.sh`, project "RT-3 01410784 A peaks rising") with `FILLK=sized`, checkpoints
   every 3 min, one commit; runner `c8/exp133/exp133.sh`; the 124/125 checkpoints set aside, not deleted. Resume is allowed only from this run's own checkpoint on
   the same commit and code diff (EXP-131 A1). Results committed from a separate worktree (EXP-132 runner note). Scored once by an
   independent verifier as EXP-124 item 3.
4. **Pass line.** EXP-124 item 4 unchanged (median inside band80 with >= 3 readable direct measurements and the EXP-123 frames
   rule). Inside band80 -> pin C exit line met on DEV (Pennypack + Sicklerville) and the exam proposal goes to Kyle. Outside ->
   the range fails at a northeast-1 site, recorded as such. Stopped at its cap -> no second run; pin C goes to "no clean test
   exists" for Sicklerville unless the coordinator decides otherwise.
5. **Cost and GPU preflight.** Measured: project set-up ~400 s (EXP-130/131), sized fill hour 18.1 s at this site (EXP-127) x 22 h
   = ~400 s, steps ~55 s per step hour (EXP-125: step h 1.1 -> 11.2 in 9 min) x 20 h = ~1,100 s. Total ~1,900 s = **0.53 GPU h;
   cap 1.0 GPU h** (3,600 s, 53 %). Pin total after: <= 3.42 of 6 GPU h. "Scored" = the check line, the frames answer and the
   level read in `c8/exp133/out/`, verdict in REGISTRY. Cheaper test considered: resuming EXP-124's checkpoint (refused: other commit).

## Result (append only, never edit the lines above)
17 Dec 2026 08:02Z, run FLOOD-CAM-20261217-0002 (THE-COW, FloodSim-c7 b585239 = the tip's app code), **STOPPED AT THE GPU CAP
(3,606 s = 1.00 GPU h) -> NOT SCORED. Pass line item 4: Sicklerville = "no clean test exists" for pin C. No rerun.**
Outputs `c8/exp133/01410784/` (paused partial, 7a3c187); checkpoint kept in the project's runs/_checkpoint (EXP-124/125's set aside by
rename). No check line, no frames answer, no level read.
- Where the time went: the 22 h fill at 3.511 m3/s took **3,119.9 s (~142 s per fill hour; 210-240 s/h in hours 1-6)** with
  `fillK sized` confirmed in the page log. The steps reached step hour ~1.2 of 20. Fill alone = 87 % of the cap.
- Cost prediction: MISS by ~8x on the fill. The estimate took EXP-127's 18.1 s/h, timed on project "RT-3 01410784 A"; this run used
  "RT-3 01410784 A peaks rising" (6.92 M cells at 2 m, EXP-122's build). Not the same model: the rate did not carry. Second
  killed-before-scoring incident of the pin (with EXP-130); the same mistake class (an estimate borrowed from a different run).
- Seen during the fill (device session, read-only): GPU 14 % at an 817 MHz clock, CPU ~4 %, nothing else heavy on the host. The fill
  is waiting on something, not computing: per-exchange readback/sync, a wall-clock pace in the page, or page throttling (untested).
  EXP-125's K 64 fill on this project ran ~300 s/h with the GPU at 30-55 %; sized cut it about 2x here, not 17x.
- The page's fill counter read "n of 10 h" through hour 22 (label bug, the run's own fill length is 22 h). Hydraulic and level
  predictions: not tested.
- Also: the build step rewrote project.json, analysis.geojson and rt1.json in the existing project folder (rebuildable from the filed
  plan; runs/ untouched).
Next (not run, needs a proposal): find what the idle-GPU fill waits on (T2, minutes of GPU or cloud SwiftShader), before any further
steady-fill GPU run on this pin.
