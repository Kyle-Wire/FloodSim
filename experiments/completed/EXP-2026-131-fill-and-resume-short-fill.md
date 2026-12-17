# EXP-2026-131: Fill switch and resume path on Pennypack with a 1 h fill: same outputs as the default?  (short proposal, T3, GPU)

Model / component: steady-flow fill + run checkpoints   Owner (thread): Get Philadelphia river flooding to its exam (pin C)   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 126 tools, off by default)   Candidate: branch claude/project-thread-mls5pz (`fillK=sized`, `resumeRun`)   Flood type: river
Region: philadelphia-pa (Pennypack 01467048, DEV; nothing is scored against measurements). Approval: coordinator (GPU, <= 2 GPU h).
Replaces EXP-2026-130, stopped at its cap unscored (its result explains why; seen before writing this: arm 1's timings and log only).

1. **Question.** Same two questions as EXP-130, at a size that reaches a score: on a real project, run end to end, does (a) the sized
   fill and (b) a stop + checkpoint + `resumeRun()` give the same outputs as the default unbroken run? Pass makes sized the default
   for steady-fill runs and clears the resume path for scored runs; fail keeps both off and EXP-130's split arms are run on this set-up.
2. **Prediction.** As EXP-130: every output file byte-identical; JSON equal except clocks, the switch and the resume record; gauge
   series equal at common times and within 0.002 m on steady levels (EXP-130's `compare.mjs`, unchanged). The fill hour at 227 m3/s
   is compute-bound (EXP-130), so the sized fill hour is expected within 0.7-1.0x of K 64's; that time is reported, not judged.
3. **Test.** T3 on THE-COW, `benchmarks/cycles/c8/exp131/exp131.sh`: "RT-3 01467048 A" with the steady test's fill set IN THE PAGE to
   1 h and no settle (project file unchanged; both arms the same, as EXP-127 did), checkpoint every 3 min, one commit. Arm 1 fillK 64
   unbroken. Arm 2 fillK=sized, the browser killed once the checkpoint is >= 7,200 s into the steps, then resumed with the same page
   edits (`c8/exp131/run.mjs` RESUME=1). `compare.mjs` arm 1 vs arm 2. DEV.
4. **Pass line.** `compare.mjs` PASS on arm 1 vs 2 = both (a) and (b) pass. FAIL = neither is cleared (the joint test cannot say
   which); both stay off and the split is run. Written now, before any arm of this experiment.
5. **Cost and GPU preflight.** Measured on EXP-130 arm 1, this host, tonight: page set-up to the first fill hour ~390 s, a fill hour
   60-300 s (300 s at K 64 after hour 2), the 17.5 h of steps ~930 s. Arm 1 ~1,700 s; arm 2 ~1,700 s + a second project load
   (~400 s) + up to 3 min of steps redone from the checkpoint = ~2,300 s. Total ~4,000 s = **1.1 GPU h; cap 1.9 GPU h** (6,840 s):
   58 % of the cap. Checkpoints every 3 min of wall time; arm 1 filed is skipped on a rerun. "Scored" = `out/compare.json` with its
   verdict line, and the verdict in `experiments/REGISTRY.csv`. Cheaper test considered: dropping arm 1 and comparing with EXP-130's
   arm 1 is not possible (that run had the 11.67 h fill).

## Result (append only, never edit the lines above)
17 Dec 2026 06:13Z, run FLOOD-PHL-20261217-0002 (THE-COW, 49eabee+dirty = the worktree's uncommitted package-lock.json, same for both
arms), 2,246 GPU s = 0.62 GPU h of 1.9: **FAIL as written.** Both arms filed (arm 1 K 64 unbroken `2026-12-17_005321`, 1,097 s;
arm 2 sized, stopped at the 11,552 s checkpoint, resume accepted at 3.21 h with the fill skipped, `2026-12-17_011226`, 1,149 s).
`compare.mjs`: 16 of 17 output files byte-identical (max_depth included); gauge series within 0.001 m (28 common times exact; 702 and
41,289 steady checks); NOT allowed: `max_speed.asc` (17,279 of 602,880 cells, largest 0.31 m/s, 99 % within 0.09 m/s, by the device
session's own read of the rasters) and 6 JSON fields that are all one number, edge outflow 9,107,378.00 vs 9,107,378.92 m3 (1e-7)
and the mass error derived from it (-1.57e-6 vs -1.48e-6).
Post hoc (code read after the result, not a verdict): both differences come from reads timed by the wall clock, like the gauge series
the comparator already allowed for. `max_speed` is "sampled at frame rate" (app/map.js 2454, 3661: `run.smax` updated only when a frame
is read back); the outflow books are fp32 per-cell GPU totals folded into fp64 at each `readState()` (src/solver-gpu.js 682-697),
whose times follow the frames, so the fp32 rounding differs with the read times. Neither is the water state. The comparator
should have treated them as sampled; it did not, and the line stands. Fill hour 1 at 227 m3/s: 57.3 s at K 64, 86.6 s sized.
Decision: sized stays OFF by default and the resume path is not cleared for scored runs. Next (EXP-2026-132, proposed, not run): a
control, the K 64 arm run again unbroken, read with the same comparator: if two identical runs differ in the same two places by the
same order, the fill and resume differences are inside run-to-run noise and a comparator with those two outputs as sampled is
registered before any further arm.

## Amendment A1 (17 Dec 2026 ~06:30Z, written and pushed BEFORE the EXP-2026-132 control ran; seen: this experiment's result only)
Why: the result above found both differing outputs are read on wall-clock frame times (post hoc). A1 says now, before the control,
exactly when that reading would let this pair be re-read as a pass. The FAIL above stands unless every condition below holds.
Rule as code: `benchmarks/cycles/c8/exp132/judge.mjs` (with `rasterdiff.mjs` on `max_speed.asc`; planted tests: identical control ->
FAIL, a control 30x smaller -> FAIL, a control the same size -> PASS).
1. EXP-2026-132's own pass line holds ("noise"): the control (EXP-131 arm 1 run again, unchanged) vs arm 1 differs ONLY in
   `max_speed.asc` and the outflow books (books.outflow and the mass fields derived from it), with a max_speed share of differing
   cells 0.5-2x this pair's and an outflow difference within 10x either way, and nonzero.
2. This pair (arm 1 vs arm 2) differs only in those same two outputs (true above).
3. This pair is no bigger than the control by more than 2x in max_speed share of differing cells, largest difference and 99th
   percentile of the differing cells, and 10x in outflow difference.
If all hold: "PASS under A1" = the sized fill and the resume path are inside run-to-run noise on this set-up, and both may be cleared
(the joint test still cannot say which would fail alone). Any other outcome: FAIL stands and EXP-130's split arms come next.
Limitation either way: `max_speed.asc` is then a frame-sampled product (not a strict maximum); that goes into STATUS as a known limit.

## Result under A1 (17 Dec 2026, from EXP-2026-132, `c8/exp132/out/judge.json`)
**PASS under A1.** (1) EXP-132 "noise" holds; (2) this pair differs only in max_speed.asc and the outflow books; (3) this pair vs the
control: max_speed share 7.16 % vs 6.28 % (1.14x <= 2), largest 0.314 vs 0.268 (1.17x), p99 0.092 vs 0.130 (0.71x), outflow
0.92 vs 0.29 m3 (3.1x <= 10). The sized fill and the stop + checkpoint + resumeRun() path are inside run-to-run noise on this
set-up; both are cleared for scored runs (the joint test cannot say which would fail alone; neither moved anything outside noise).
Decision: resume path CLEARED (same commit + same code diff only). `fillK=sized` CLEARED for use, but stays OFF by default: at
227 m3/s it was slower (fill hour 1: 86.6 s vs 57.3 s); it pays at low flow (EXP-127: 16.7x at Sicklerville). Scored runs pick
it per run in their proposal.
