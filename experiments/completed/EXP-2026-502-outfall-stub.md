# EXP-2026-502: Is the tide-outfall book miss half the last pipe's volume, and does a short stub at the outfall remove it?  (short proposal, T2)

Model / component: FloodSim, toINP + Coupler   Owner (thread): compound   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: claude/project-thread-eyuo30 (sandbox knob only, no src change)   Flood type: Compound (cross-type)

1. **Question.** EXP-501 named B5: the unbooked volume is the outfall half of the last conduit, filled by the imposed
   stage depth. Fails if the miss does not scale with that pipe's volume.
2. **Prediction (before running).** V5 scene (tide to 1.0 m, no street exchange), only the length of C0 changed:
   L 20 m → miss ≈ 2.8 m³ (±1); L 80 m → ≈ 11 m³ (±3), i.e. the book error grows roughly in proportion. Stub: C0 split into
   37.5 m + a 2 m stub to the outfall (same diameter, stub invert = outfall invert) → miss under 0.6 m³ (90 % less), and
   the S3 scene's book under 1 % with the street level at high water unchanged (1.400 ± 0.005 m).
3. **Test.** T2, `sheet.mjs` knobs SHEET_C0L (length of C0, m), SHEET_STUB (stub length, m). SANDBOX.
4. **Pass line.** B5 confirmed if L20 < L39.5 < L80 in miss with ratio within a factor 1.5 of the length ratio; stub
   accepted as a fix candidate if the S3 book is under 1 % and the level holds. Else B5 dropped.
5. **Cost.** CPU, 4 runs × ~5 min. If kept, the app fix is a toINP option (stub at every outfall that can see a stage),
   off by default, with a sandbox case and the K-case rerun (`run.mjs --check`), plus tidal/sea-level reruns of their repros.

## Result (append only, never edit the lines above)
**11 Dec 2026, CPU, 4 runs × 4-6.5 min.** Results `results/sheet-exp502-*.json`. Miss = SWMM in − out − final stored (initial 0).

| Run | Outfall pipe | SWMM in / out / stored, m³ | Miss, m³ | Book | Predicted |
|---|---|---|---|---|---|
| V5 (EXP-501) | C0 39.5 m | 32 / 8 / 31 | −7 | −19.9 % | (reference) |
| L20 | C0 20 m | 30 / 8 / 25 | −3 | −10.7 % | 2.8 ± 1 ✓ |
| L80 | C0 80 m | 38 / 9 / 42 | −13 | −34.4 % | 11 ± 3 ✓ |
| V5 + stub 2 m | C0 37.5 m + 2 m stub | 51 / 21 / 31 | −1 | −1.56 % | under 0.6 ✗ (86 % less, not 90 %) |
| S3 + stub 2 m | as above | 213 / 182 / 31 | +0.1 | **+0.06 %** | under 1 % ✓; street level 1.400 ✓ |

- **B5 confirmed:** the miss scales with the outfall pipe (L80/L20 = 4.3 against a length ratio of 4; line: within 1.5×).
  The unbooked water is the outfall half of the last conduit, filled by the stage depth imposed at its end.
- **Stub = fix candidate (accepted under line 4):** S3's book goes from −3.44 % to +0.06 % with the street unchanged.
  On the bare tide scene (V5) it leaves 1 m³ (1.6 %), short of the 90 % prediction: the stub still half-fills, so its
  length should be as short as SWMM's routing step allows.
- **Next:** a `toINP` option that adds a short stub before every outfall that can see a stage (toStream, tideGate,
  off-site with a stage), off by default; a sandbox case with its answer fixed first; `run.mjs --check` (K7/K14 should
  move toward 0); the tidal TSH3 and sea-level EXP-600 repros rerun with it. Core / Street ponding / Tidal / Sea level
  to be told; it touches shared drainage code, so it needs a full note to every type owner (rules §1).
