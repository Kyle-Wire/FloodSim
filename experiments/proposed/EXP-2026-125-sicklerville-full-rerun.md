# EXP-2026-125: Sicklerville rerun to the end, cap 2.0 GPU h (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner: Score the Sicklerville river test   Date: 16 Dec 2026   Status: Proposed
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
