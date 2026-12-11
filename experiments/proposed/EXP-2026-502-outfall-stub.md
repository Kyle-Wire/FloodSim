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
