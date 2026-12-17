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
