# EXP-2026-125: Sicklerville rerun to the end, cap 2.0 GPU h (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner: Score the Sicklerville river test   Date: 16 Dec 2026   Status: Stopped
Champion commit: main 226a38b   Candidate: none   Flood type: river   Region: camden-nj (01410784, DEV)

1. **Question.** As EXP-2026-124 (same question, prediction, test, rules and pass line, all unchanged): is Sicklerville's median level
   error inside band80 [-0.359, +2.134] m? EXP-124 stopped at its 1.5 h cap 0.9 step hours from the end after a slow fill; not scored.
2. **Prediction (unchanged, written before any level was compared).** Both steps steady, outlet share 0.95-1.05, levels within
   0.02 m of EXP-122-r2's, frames pass the EXP-123 rule, median e +0.2 to +1.0 m (inside band80 and band50), >= 5 of 7 readable.
   Cost prediction: 3850-5600 s (the two measured runs), i.e. 1.1-1.6 GPU h.
3. **Test.** `c6/exp125/exp125.sh` = exp124.sh with cap 7200 s and the cap-path fix; same build, runner and check. From the start (a
   checkpoint resume would be cheaper, ~0.1 h, but the RT-3 runner has no resume path for steady-fill runs and it has never been
   checked; adding one now would be new untested tooling on the scoring run). The EXP-124 checkpoint is set aside, not deleted.
   Scored once by an independent verifier as EXP-124 item 3.
4. **Pass line.** EXP-124 item 4 unchanged. In addition: if this run stops at its cap or fails a trigger, Sicklerville is closed for the
   probe (no further run this cycle).
5. **Cost.** 1.1-1.6 GPU h, cap 2.0 (the coordinator's limit). Cheaper tests considered: the resume (above), a coarser 4 m grid (a
   different model from the one the rule and prediction were written for).

## Result (append only, never edit the lines above)

**16 Dec 2026, STOPPED AT THE GPU CAP -> NOT SCORED; Sicklerville closed for this probe (pass line item 4). 2.00 GPU h (7203 s).**
Run FLOOD-CAM-20261216-0005 (FloodSim-c6 afb4aef), outputs `c6/exp125/01410784/` (440cbdf); queued 18:34Z, GPU 20:27Z, stopped
22:27:44Z at step time 11.2 of 20 h. Checkpoint kept (the cap-path fix worked); EXP-124's 19.1 h checkpoint set aside beside it.
exp.py closed `stopped`; run manifest cancelled. No check line, no frames answer, no level read.
- Where the time went: the 22 h low fill took **6492 s** (r2 2453 s, EXP-124 3817 s), a steady ~5 min of wall time per fill hour
  with the GPU at 30-55 %, P0, no throttle, nothing else on it. The steps then ran fast: step hours 1.1 -> 11.2 in 9 min, as in
  r2. So the cost of this test is set by the fill, and the fill's speed is not the GPU's: it tracked something on the host (THE-COW
  had surge, heat and fire CPU jobs running through EXP-124 and 125 but not r2 at 04:00Z; not tested). The proposal's cost line
  (3850-5600 s) was wrong by the fill alone.
- Cost prediction: miss. Hydraulic and level predictions: not tested.
- For the next river cycle (not run): (1) find why the fill phase is wall-clock bound (time a fill hour with the CPU idle vs loaded,
  T2, minutes of GPU); (2) a checked resume path for steady-fill runs in the RT-3 runner, then resume EXP-124's 19.1 h checkpoint
  (~0.9 step h, minutes of GPU), registered before it runs. Both need a new proposal; Sicklerville is closed for this probe.
