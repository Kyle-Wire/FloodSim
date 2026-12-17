# EXP-2026-127: Time the fill on THE-COW: host load vs batch size (short proposal, T2 GPU, coordinator approval)

Model / component: steady-flow fill speed (tool time, not physics)   Owner: Improve river flooding, next cycle   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 120 tools)   Candidate: branch claude/project-thread-x81oxb (`fillK` from EXP-126)   Flood type: river
Region: camden-nj (Sicklerville 01410784 project, DEV; no level is read). Approval: coordinator (GPU, cap 0.5 GPU h).

**Why (written before running).** The 22 h fill at Sicklerville took 2453 s (EXP-122-r2), 3817 s (124) and 6492 s (125) on the same
build, with the GPU 30-55 % busy and steps after it fast. Two causes compete: H1 the fill is bound by host round trips (two GPU
read-backs per 2 s exchange, ~80,000 in 22 h, slower when THE-COW's CPU is loaded by other jobs, as during 124/125); H2 it wastes
GPU work on empty steps (EXP-126).

1. **Question.** Which of H1 and H2 sets the fill's wall time? Kills H1 if a CPU load does not slow the fill by >= 1.3x; kills H2
   if sized batches do not speed it by >= 1.3x.
2. **Prediction.** Seconds per fill hour, Sicklerville 2 m: idle K 64 ~110 s (r2's rate); loaded (all cores but two busy) K 64
   >= 1.5x that; idle sized K 1.5-3x faster than idle K 64.
3. **Test.** T2 GPU on THE-COW, the EXP-122-r2 project with the fill cut to 2 h (`steadyTest.fill.hours` override in the page, no
   steps, no run filed): four arms, each timed from the log's "Fill: 1 of 2 h" to "Fill: 2 of 2 h" (one hour, after start-up):
   idle K 64, idle sized K, loaded K 64, loaded sized K. Load = `stress`-style busy loops on all but 2 cores, started and stopped by
   the script. Same GPU queue (wait_for_gpu.sh, SPARC Live log, run id).
4. **Pass line.** H1 holds if loaded/idle >= 1.3x at K 64; H2 holds if idle K64 / idle sized >= 1.3x. Both can hold. Neither
   holding = the fill is slow for another reason (say so; next look = Chrome timer/occlusion throttling).
5. **Cost.** ~4 x (start-up ~3 min + 2 fill h at <= 4 min) ~ 0.4-0.5 GPU h, cap 0.5. Cheaper test: EXP-126 first (cloud, free).

## Result (append only, never edit the lines above)
