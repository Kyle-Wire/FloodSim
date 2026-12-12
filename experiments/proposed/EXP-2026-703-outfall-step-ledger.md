# EXP-2026-703: per-step ledger at a tide outfall (FLD-E5b)  (short proposal, T2)

Model / component: FloodSim / SWMM books (src/swmm.js), shared   Owner: Core   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate branch: claude/core-outfall-books-12120149 (PR 75)   Flood type: Core

1. **Question.** EXP-702's L·a/2 term over-corrects the unit pipe (+5.4 %) and under-corrects K1/K5/K9. Where does the
   unbooked water appear: in the first minutes when the stage is first imposed (start-up), or steadily each step?
2. **Prediction.** H-start: most of the gap (>70 %) opens in the first 5 minutes after the stage is first set, as one
   jump in the outfall-end area with no flow; after that the per-step gap is under 1 % of the step's exchange.
   H-steady: the gap grows with time at a roughly constant rate (time-step booking).
3. **Test.** T2 CPU, the EXP-702 unit pipe (200 m, 1.5 m circle, FREE outfall, stage 0.4 m set each minute) plus a
   variant with stage ramped 0 -> 0.4 m over 30 min. Each 60 s: pipe volume from node depths, L·(a(y_up)+a(y_out))/2,
   against booked flow through the outlet (−q·dt) and the report's totals.
4. **Pass line.** H-start holds if >70 % of the end-of-run gap is in place by minute 5 in the step case and the ramp
   case's gap is under a third of the step case's. Otherwise H-steady.
5. **Cost.** CPU only, minutes, 0 GPU. Standing approval 11 Dec (coordinator).

## Result (append only, never edit the lines above)
