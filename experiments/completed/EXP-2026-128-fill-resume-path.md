# EXP-2026-128: A resume path that skips the fill: resumed run = unbroken run? (short proposal, T2, standing approval)

Model / component: run checkpoints (app/map.js `prepareRun`, `resumeCheckpoint`; src/checkpoint.js)   Owner: Improve river flooding, next cycle   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 120 tools)   Candidate: branch claude/project-thread-x81oxb   Flood type: river (any steady-fill run)
Region: none (synthetic, no data). Approval: standing approval 12 Dec (T2, cloud CPU, < 1 h).

**Why (written before running).** A checkpoint holds the run's whole state, the fill's end state (`run.warm`) included, but resuming
one means `prepareRun` first, and `prepareRun` runs the whole fill again (the slow part, 40-110 min at Sicklerville) before the
checkpoint is put back. The forcing fingerprint also includes the fill's hours and settle record, so a run prepared without the
fill would be refused. EXP-124 stopped at its cap 0.9 step h from the end with a checkpoint that a fill-free resume could finish in
minutes.

1. **Question.** With (a) `prepareRun(r, { resume: true })` skipping the fill, (b) `run.warm` put back from the checkpoint before
   the fingerprint check, and (c) `window.__floodsim.resumeRun()` for headless runners, does a run stopped mid-way and resumed give
   the same end state as one never stopped? Kills the path if it does not.
2. **Prediction.** Component level (cloud SwiftShader, synthetic channel with fill + steps, stopped at a quantum): every solver
   storage buffer and the solver's JS books identical after resume to the unbroken run; the fingerprint of a resumed run equals the
   checkpoint's; with no checkpoint, or a fingerprint that differs, the resume refuses and the run is untouched. Off by default:
   no change to any run that does not ask to resume (test suites unchanged).
3. **Test.** T2 cloud: `benchmarks/cycles/c7/exp128/` (GPU solver in Chromium/SwiftShader: unbroken vs stopped + `gpuSnapshot` /
   `solverState` into a fresh solver + `gpuRestore` / `applyState`, then on); plus `tests/run-checkpoint-tests.mjs` cases for the warm
   part restored before the fingerprint; `npm test` before and after.
4. **Pass line.** Byte-identical buffers and books; refusals as stated; `npm test` passes as before. Any difference = path dropped.
5. **Cost.** ~20 min cloud CPU, no GPU. The app-level check on a real project is EXP-129.

## Result (append only, never edit the lines above)
17 Dec 2026: NOT RUN. The path is built (61f1de6: prepareRun { resume }, warm restored before the fingerprint check, resumeRun()),
tests/run-checkpoint-tests.mjs has the two warm-restore cases (PASS) and `npm test` passes all 65 suites with it; the component
test `benchmarks/cycles/c7/exp128/case.js` is written but was not run: Kyle paused all model work at 03:04Z. Reopen by running it.

### A1 (17 Dec 2026, before any run of case.js; pin C, thread "Get Philadelphia river flooding to its exam")
Seen before writing this: EXP-126's result only (TL, the GPU tile scratch list, differs between two runs that are otherwise
identical, because its order comes from GPU atomics). Change: TL is compared and reported but left out of the pass line, as
EXP-126 left DT's step counter out; every other solver buffer, DT's clock and the JS books must still match byte for byte.
Nothing else changes. Run in the cloud (SwiftShader), result in `benchmarks/cycles/c7/exp128/result.json`.
17 Dec 2026 (pin C, branch claude/project-thread-mls5pz at eb641e1, cloud SwiftShader WebGPU, 630 s wall): **PASS under A1.**
Unbroken run to 1,200 s vs stopped at 900 s, packed and unpacked as a checkpoint, rebuilt fresh with no fill, restored and run on:
every solver buffer identical except TL (271 words, the scratch list A1 sets outside the line); DT identical (clock 1,200 s, step
counter 15,172 both); JS books identical to the last digit (volume 12,262.92 m³, inflow 125,700.01 m³, outflow 124,543.09 m³,
relative error -1.3e-8). `npm test` (node 22 in the cloud) passes as before, including tests/run-checkpoint-tests.mjs (warm restore
before the fingerprint, refusal with no checkpoint or a changed fingerprint). Result `benchmarks/cycles/c7/exp128/result.json`.
Next: EXP-129 (finish EXP-124 from its checkpoint, already approved, cap 0.3 GPU h) and EXP-130 (real project, fill switch).
