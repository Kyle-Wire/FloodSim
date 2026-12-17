# EXP-2026-129: Finish EXP-124's run from its checkpoint through the resume path (short proposal, T3 GPU, coordinator approval)

Model / component: river level test runner (`rt3`/c5 run.mjs + resume), Sicklerville 01410784   Owner: Improve river flooding, next cycle   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 120 tools)   Candidate: branch claude/project-thread-x81oxb (EXP-128 path)   Flood type: river
Region: camden-nj (01410784, DEV). Approval: coordinator (GPU, cap 0.3 GPU h). Only if EXP-128 passes.

**Why (written before running).** EXP-124 (same build as EXP-122-r2, rising steps 3.5 then 14.6 m3/s) stopped at its 1.5 GPU h cap
at 19.1 of 20 step hours, after a fill that took 3817 s. Its checkpoint is in the project as `runs/_checkpoint.aside-202740`.
The run is DEV and was to be scored by an independent verifier with `c6/exp124/check.mjs` (EXP-123 frames rule).

1. **Question.** Does the resume path work on a real project end to end: the checkpoint accepted (same forcing), no fill run,
   the run finishes and files a record with gauge_cells.json, and the record says it was resumed (resumedAt) with the fill record
   (hours, settle history) of the checkpoint? Kills the runner path (not the component) if not.
2. **Prediction.** "Resumed at 19:0x" in the log within 5 min of opening; no "Fill:" line; run filed with resumedAt ~ 68,800 s and
   steadyFill.hours = EXP-124's; GPU time 5-15 min. Frames rule: R1 passes (both read windows recorded), R2 passes unless the
   resume gap is counted (the reading series carries over in the checkpoint, so it should not be).
3. **Test.** T3 GPU on THE-COW. EXP-125's checkpoint set aside (renamed, kept), EXP-124's renamed back to `runs/_checkpoint`;
   `node benchmarks/cycles/c7/exp129/run-resume.mjs "<project>"`; outputs under `c7/exp129/01410784/`; then
   `c6/exp124/check.mjs`. Filed for an independent verifier (a fresh subagent) who scores it once with the EXP-124 rules. A level is
   read only by that verifier, DEV only.
4. **Pass line.** (tool) record filed, resumedAt between 68,000 and 70,000 s, no fill in the log, fill record equal to the
   checkpoint's, GPU time < 0.3 h. Fail = any of these. The level verdict is the verifier's, recorded separately.
5. **Cost.** <= 0.3 GPU h (cap), ~2 min CPU. Cheaper test: EXP-128 (cloud) first.

## Result (append only, never edit the lines above)
17 Dec 2026: NOT RUN (no GPU used). Waited on EXP-128, then Kyle paused all model work (03:04Z). Approval recorded on THE-COW (CHI
inbox 7eb6020); EXP-124's checkpoint still sits in the project as runs/_checkpoint.aside-202740, untouched.

17 Dec 2026 (pin C thread, before any run): **WITHDRAWN, not run.** A static read of app/map.js found that the forcing fingerprint a
checkpoint must match includes the app's commit (`forcingRecord().commit`, from the server's checkout). EXP-124's checkpoint was made
on the c6 runner's commit; the resume path exists only on later commits, so `resumeRun()` would refuse it ("the checkpoint is of a run
with different settings"). Making it match would mean weakening that check, which is not worth it for one run. The resume test on a
real project moves to EXP-2026-130 arm 3 (one commit). Sicklerville gets a fresh full run with the sized fill instead (next
proposal, after EXP-130). The checkpoint `runs/_checkpoint.aside-202740` stays untouched. No GPU used.
