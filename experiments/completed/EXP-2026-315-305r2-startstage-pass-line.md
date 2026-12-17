# EXP-2026-315: the 305-r2 pass line with startStage (reading bookedPct, tested on unseen tides)  (short proposal, T0)

Model / component: SWMM books reading for tidal GPU runs   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Done (written)
Champion commit: 4225a4f (PR 121 head; bookedPct from Core EXP-717 on main)   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV

1. **Question.** What books line lets EXP-305-r2 run with startStage without passing on numbers already seen?
2. **Prediction.** n/a (a written line). It is EXP-305 A4.
3. **Test.** T0: the line is written and pushed before EXP-316/317/318 run; 316-318 supply P2 and P3.
4. **Pass line.** The line is fixed in EXP-305 A4 before any of its inputs are computed (commit order shows it).
5. **Cost.** Desk. Standing approval 12 Dec (T0).

## Result (append only, never edit the lines above)
17 Dec 2026 ~02:45Z: written as EXP-305 A4 (precondition P1-P3 and books part (d)), pushed with 316-318 proposals
before any run.
