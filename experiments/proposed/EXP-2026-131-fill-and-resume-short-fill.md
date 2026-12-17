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
