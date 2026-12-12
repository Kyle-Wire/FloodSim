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
**11 Dec 2026, CPU, commit with this text.** Results `results/exp503b.json` (stub 2 m, 14 cases × 2 rules),
`results/exp503-base-K5K9.json` (stub off control), `results/sheet-exp503-*.json`. (A first full run's file was overwritten
by an empty merge of mine; it was rerun in full, same numbers on every case it printed.)

- T0: `run-phase1-tests` all pass; stub off writes the same `.inp`.
- Sheet scene: S3 **+0.027 %** (was −3.44 %), street level 1.400 m unchanged ✓; V5 −2.30 % (was −19.9 %; predicted ≈ −1.6).
- One-system sandbox, rule 'local': K7 −1.16 → **−0.11 %** and K14 → **−0.10 %**, both now pass ✓. But **K1 (+3.8 %),
  K5 (+13.3 %) and K9 (+13.3 %) now fail their SWMM books**; with the stub off they pass (control: K5, K9 local pass).
  Local 10 of 14 (was 11). Rule 'stage': 5 of 14 (was 4), K5 newly fails (+13.3 %).
- **Verdict under line 4: DROPPED as built** (passing cases broke). The stub fixes the cases where the tide moves water
  through the outfall pipe (S3, K7, K14, sea-level EXP-600) and breaks the cases where almost nothing moves (K1 still tide,
  K5/K9 gate held shut; inflow 15 m³, miss ≈ 2 m³). Lead: the stub junction always sits under the stage, surcharged; its
  slot / minimum-surface-area storage (1.2 m²) is booked differently. Untested.
- Not wired into the app. The option stays in toINP (off by default, byte-identical) for the next test; it must not be used
  in any run until a variant passes every case.
- Next: EXP-2026-504, the stub junction's storage (minimum surface area, rim) and lengthening on K1/K5/K9 with a ledger.

**Correction (12 Dec, from Core, EXP-2026-701 / PR 75):** K5 without a stub never truly passed its book. Its routed
volume is under the A1 floor, so the check was skipped (4 m³ in, 13 m³ stored: 9 m³ of tide appears behind a shut gate).
The +13 % with the stub is mostly SWMM's own convention: surcharge storage above the crown at MIN_SURFAREA is left out of
its stored volume (2.5 m³ in K5). Core's shaft correction (`COMPOUND_SHAFT=1`) handles that. The imposed-stage part
stays open as FLD-E5b. The verdict "not fit for runs" stands.
