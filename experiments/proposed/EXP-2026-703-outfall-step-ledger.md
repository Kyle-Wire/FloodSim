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

**12 Dec 2026, cloud CPU, seconds, 0 GPU. Verdict: neither H-start nor H-steady. The unbooked water is a (nearly
reversible) function of the outlet depth.** Script benchmarks/compound/exp703/ledger.mjs, rows in ledger.json, chart
project files flood-core/02-exp703-outfall-ledger.png.

- Ledger check: pipe volume rebuilt from node depths minus water booked through the outlet ends at 58.5 m³ in the step
  case; SWMM's own report misses by 58.6 m³. The ledger reproduces the books.
- Step (0.4 m at once): gap 62.7 m³ at minute 1, 58.2 by minute 5, then flat (58.5 at 60). >70 % by minute 5: yes.
- Ramp (0 to 0.4 m over 30 min): gap climbs with the stage to 61.5 m³ and stays. Not under a third of the step case,
  so H-start fails. Once the stage is held, the gap does not grow, so H-steady fails too.
- Up and down: gap 34.6 m³ at 0.2 m stage rising, 34.8 falling; 12.6 m³ at the end (stage 0, outlet depth 0.2 m).
  The water leaves as the tide falls.
- So the miss is tide water that enters the outlet end of the pipe from the boundary without passing SWMM's conduit
  flow: about 0.89 to 0.93 × L·a(y_out)/2 at high tide, ~0.9 to 1.0 at low. Path matters a little (step 58.5 vs ramp
  61.5 at the same depth). It is a book convention, not water created by the solver: after the stage settles, the
  booked flows are faithful.
- Practical reading for compound/tidal: a run that starts with pipes below the tide pre-filled to it and ends at the
  same tide stage has almost no net outlet-half term; scoring books between two equal tide stages removes it.
- K1/K5/K9 (EXP-702) are under-corrected by ~1.6 %, while this term's own error at their outlet (6.2 m³ × ~10 %) is
  ~0.6 m³: the K-case remainder is mostly something else. Next lead (not started): per-outfall ledger on K5 (gated
  outfalls, flap gate opening and closing).
