# EXP-2026-503: The outfall stub as a toINP option, on the one-system sandbox and the sheet scene  (short proposal, T2/T3)

Model / component: FloodSim, src/drainage.js toINP (`outfallStub`, off by default)   Owner (thread): compound   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: claude/project-thread-eyuo30 (this commit)   Flood type: Compound (shared drainage code)

1. **Question.** Does the stub built into toINP reproduce EXP-502's hand-made stub, and does it fix the old K-case book
   failures without breaking any case? Sea level confirmed the books part on its gated repro (−15.8 % → +1.35 % with a
   2 m stub) and found its shut-gate start-up leak is separate (77 → 93 m³, FLD-E5): not expected to be fixed here.
2. **Prediction (before running).** Off: `.inp` byte-identical (unit test passes, done). On, 2 m: sheet S3 book under 1 %
   (EXP-502 hand stub +0.06 %), street level 1.400 ± 0.005 m; V5 about −1.6 %. One-system sandbox, both rules: every case
   that passes today still passes; K7 and K14 SWMM books (−1.16 %) move under 1 %, but their gate-hold failure at 2 h may
   remain (separate leak). K8 (sill reference) stays failed.
3. **Test.** `node tests/run-phase1-tests.mjs` (T0); `SHEET_STUB_INP=2 node benchmarks/compound/sheet.mjs --cases S3`
   (and V5); `COMPOUND_STUB=2 node benchmarks/compound/run.mjs` in 4 parts (T2/T3). SANDBOX.
4. **Pass line.** Kept as an off-by-default candidate if: no case that passes with the stub off fails with it on, the S3
   book is under 1 % and K7/K14 books improve. Dropped if any passing case breaks.
5. **Cost.** CPU, ~30 min in the cloud. App wiring (an input) and GPU parity come later, after the owners are told.

## Result (append only, never edit the lines above)
