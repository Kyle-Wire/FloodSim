# EXP-2026-130: Sized fill and the resume path on a real river project: same outputs as an unbroken default run?  (short proposal, T3, GPU)

Model / component: steady-flow fill (app/map.js warmUp, src/steady.js fillBatchK)   Owner (thread): Get Philadelphia river flooding to its exam (pin C)   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 126 tools, off by default)   Candidate: branch claude/project-thread-mls5pz (`fillK=sized`)   Flood type: river
Region: philadelphia-pa (Pennypack Creek 01467048, DEV, already read by EXP-120; nothing is scored here). Approval: coordinator (GPU, <= 2 GPU h).

1. **Question.** EXP-126 found the water state and books byte-identical with `fillK=sized` on a synthetic channel, and EXP-127 timed
   the fill 16.7x faster on THE-COW. Do the two fill settings give the same outputs on a real project run end to end (fill, every steady
   step, the files a run writes)? If yes, sized becomes the default for steady-fill runs (pin C step 1). If no, the switch stays off and
   the difference is traced before any river run relies on it. Second question, same project: does a run stopped mid-way and
   finished through EXP-128's resume path (`resumeRun()`) give the same outputs as the same run unbroken? If no, the resume path is
   not used for scored runs.
   Found before writing this (T0, reading app/map.js): the forcing fingerprint a checkpoint must match includes the app's commit
   (`forcingRecord().commit`), so a checkpoint made on one commit is refused on another. EXP-129 (resume EXP-124's checkpoint, made
   on the c6 runner's commit, with the new code) would therefore be refused; it is withdrawn (see its file). The resume test moves here,
   on one commit.
2. **Prediction.** Every raster and table the run writes (`*.asc`, `*.csv`, `*.inp`, `*.rpt`, `*.geojson`) byte-identical; `summary.json`,
   `gauge_cells.json`, `lines.json` equal value by value except the run's clocks and the switch (`compare.mjs` ALLOWED list); the sized
   arm's fill takes far less wall time (EXP-127: 302 s vs 18.1 s per fill hour at Sicklerville; Pennypack is smaller, so the gain may be
   less). The GPU tile scratch list TL is not written to any output, so it cannot show up here. The resumed arm matches the unbroken
   sized arm the same way (its resume record allowed). Gauge readings are taken when the page reads a frame, on the wall clock, so
   they fall at different model times in two identical runs: they are judged at the times both runs read (exact) and, where the
   level is steady, by interpolation (within 0.002 m), not value by value.
3. **Test.** T3 on THE-COW: `benchmarks/cycles/c8/exp130/exp130.sh` runs "RT-3 01467048 A" three times on one commit, checkpoint every
   3 min: arm 1 fillK 64; arm 2 fillK=sized; arm 3 fillK=sized, the browser killed once the project's checkpoint is 2 model hours into
   the steps, then finished by `c7/exp129/run-resume.mjs`. `c8/exp130/run.mjs` = EXP-120's runner plus the URL switch and the
   checkpoint interval. `c8/exp130/compare.mjs` on arm 1 vs 2 (fill) and arm 2 vs 3 (resume). DEV.
   The comparator was checked on planted cases before any arm: identical files pass; a changed raster fails; a gauge reading off
   by 0.009 m at a steady time fails; a reading changed at a time both runs read fails; readings at different times on a steady
   level pass.
4. **Pass line.** (a) Fill: `compare.mjs` arm 1 vs 2 PASS (no difference outside ALLOWED, every output file identical, none
   missing, gauge series as in 2). FAIL = sized stays off by default. (b) Resume: arm 2 vs 3 PASS. FAIL = no scored run uses the
   resume path. The two lines are read separately.
5. **Cost and GPU preflight (VALIDATION-MODE section 7).**
   - Wall time to a scoreable state: arm 1 ~1,250 s (EXP-120's P3 of this project: 1,250 s with a 11.67 h fill at K 64, on an idle
     host), arms 2 and 3 <= arm 1 each (arm 3 adds one project load, ~2 min). Total ~0.95 GPU h; a loaded host could slow the K 64
     fill (EXP-125 ran 2.6x slower), so **cap 1.5 GPU h** (5,400 s): expected use 63 % of the cap (just over the 60 % guide; the
     arms are independent, so a stop at the cap still leaves arm 1 vs 2 scored if arm 3 is the one cut).
   - Checkpoint plan: the app checkpoints every 3 min of wall time in every arm; each arm is ~21 min. An arm cut by the cap or a tool
     failure is rerun from scratch next time (the runner skips filed arms). The project's own `runs/_checkpoint` is set aside by rename.
   - What "scored" means here: `compare-fill.json` and `compare-resume.json` written with their verdict lines, and both verdicts in
     `experiments/REGISTRY.csv`.
     No measured level is read or scored.
   Cheaper test considered: EXP-126 (synthetic, done) and EXP-128 (resume, done, cloud) are the cheap tiers; only a real project tests
   the files a run writes and the real fill/settle record.

## Result (append only, never edit the lines above)
17 Dec 2026 05:23Z, run FLOOD-PHL-20261217-0001 (THE-COW, branch at 3d18271): **STOPPED AT CAP, NOT SCORED** (5,403 s = 1.50 GPU h;
runner's own cap guard, no error). Arm 1 (fillK 64) filed `2026-12-17_000427` in 4,297 s, of which the 11.67 h fill took 3,057 s
(Fill lines exactly 300 s apart after hour 2) and the steps ~930 s. Arm 2 (sized) reached fill hour 3 of 11.67 at the cap, about
3.5-4.5 min per fill hour by the log; arm 3 not started. No verdict on either line.
Why (post hoc): the estimate used EXP-120's `results.wallClockS` (1,250 s), which counts the steps only, not the fill: the same
mistake the c7 lesson warned of. And at this project's fill flow (227 m3/s, deep channel, small dt) the fill needs about as many
real steps per 2 s exchange as K 64 gives, so sizing saves little here (it saved 16.7x at Sicklerville's low fill flow): the fill
is compute-bound, not batch-bound. Not measured as a finding (3 fill hours only). Killed-before-scoring incident logged (VALIDATION-MODE
section 7 row to add). Next: EXP-2026-131, the same two questions on the same project with the fill set to 1 h in the page.
