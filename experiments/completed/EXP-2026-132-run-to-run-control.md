# EXP-2026-132: Run-to-run control: do two identical default runs differ where EXP-131 did?  (short proposal, T3, GPU)

Model / component: run outputs (frame-timed reads)   Owner (thread): Get Philadelphia river flooding to its exam (pin C)   Date: 17 Dec 2026   Status: Approved (coordinator, cap 0.6 GPU h, CHI main 3adbbe1, 17 Dec 06:21Z)
Champion commit: main 903cec0   Candidate: branch claude/project-thread-mls5pz   Flood type: river. Region: philadelphia-pa (Pennypack, DEV, not scored).

1. **Question.** EXP-131 failed on `max_speed.asc` (2.9 % of cells, up to 0.31 m/s) and the edge-outflow books (1e-7). The code says both
   are read on frame times that follow the wall clock. Is that run-to-run noise (same in two identical K 64 unbroken runs) or the fill
   switch / resume? Kills the "noise" reading if two identical runs are byte-identical there.
2. **Prediction.** The repeat of EXP-131 arm 1 (same commit, same page edits) against EXP-131 arm 1 differs in `max_speed.asc` (some % of
   cells, same order of size) and in the outflow books (order 1e-7), and nowhere else that `compare.mjs` checks; gauges within 0.002 m.
3. **Test.** T3 on THE-COW: `exp131.sh` arm 1 only, run again (new run folder), `compare.mjs` vs EXP-131 arm 1, plus a raster diff of
   `max_speed.asc` (cells differing, largest, 99th percentile) for both pairs, written by `c8/exp132/rasterdiff.mjs`; both verdicts by `c8/exp132/judge.mjs` (registered with this file, before the run; runner `c8/exp132/exp132.sh`).
4. **Pass line.** "Noise" holds if the control pair's differing set is the same two outputs, with the max_speed share of differing cells
   within 0.5-2x of EXP-131's and the outflow difference within 10x. Then a comparator v2 (max_speed and the outflow books judged as
   sampled, by the control's own spread) is registered and the fill + resume pair is re-read with it (no GPU). If the control is
   byte-identical, the fill or the resume made the difference: split arms next.
5. **Cost.** ~1,100 s = 0.3 GPU h measured (EXP-131 arm 1); cap 0.6 GPU h (51 %). Checkpoint every 3 min; scored = compare-control.json
   verdict line + REGISTRY. Needs coordinator approval.

## Result (append only, never edit the lines above)
