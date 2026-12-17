# EXP-2026-424: Michael regional surge with land-sheltered vortex wind (DEV gauges)  (short proposal, T2)

Model / component: FloodSim regional surge forcing      Owner (thread): "Check surge bay winds against stations"      Date: 17 Dec 2026      Status: Proposed
Champion commit: main (regional surge off by default)     Candidate branch/commit: claude/project-thread-25hf7v      Flood type: storm surge

1. **Question.** EXP-423 brought the St Andrew Bay landfall wind from 2 x to 1.2-1.4 x measured by reducing only the
   vortex share for upwind land, with the ERA5-led hours untouched. Does that remove the Panama City / PC Beach
   landfall drawdown, and what does it do to the core four? Kills, if Panama City moves < 0.10 m: "the drawdown is
   the bay wind" (then it is the water side: the pass, the bed or the eye's pressure field).
2. **Prediction.** Panama City peak up 0.2-0.5 m (miss -0.61 -> -0.1 to -0.4), PC Beach up 0.1-0.3 (-0.41 -> -0.1 to
   -0.3), Apalachicola down 0.05-0.20 (its landfall wind from the S passes over the barrier island and marsh; -0.67 ->
   -0.75 to -0.85), Cedar Key within 0.05 m (vortex weight ~0 there in the scoring hours). Core median 0.25-0.40 m.
   Forerunner (9 Oct) unchanged within 0.02 m at every gauge (vortex weight 0). Read-out B (no line on the model,
   diagnosis only): mean model minus observed level, 9 Oct 00Z to 10 Oct 06Z, at the four core gauges and the three
   far gauges (Pensacola, Clearwater Beach, St Petersburg). If all seven are low by > 0.10 m with a spread < 0.15 m the
   forerunner deficit is basin-wide (box edge or remote Gulf level: next lead); if it grows towards the panhandle
   (> 0.15 m spread, largest near the track) it is shelf set-up inside the box.
3. **Test.** T2, DEV gauges only (Michael TEST and SEALED marks unopened). Exactly the 418 R line at 1/96 deg (EXP-414
   box, forcing H, `--blend-dx 28000`, Rmax and B as fitted, Cd cap 0.0025) plus `--land-z0 <z0dir-michael-96.bin>
   --land-part vortex` (EXP-423). Nothing else changes. `node benchmarks/surge/regional/run-regional.mjs grid era5
   ... --storm michael --forcing H --blend-dx 28000 --land-z0 ... --land-part vortex --tag H-R-landv`.
4. **Pass line.** 418's line, unchanged: core median |miss| <= 0.30 m and at least 0.0508 m (2 in) better than
   leave-one-out (0.587). Also no core gauge worse by > 0.15 m than in 418 R. If Panama City moves < 0.10 m, the
   bay-wind idea is dropped for the drawdown. Not default either way (one storm; Sandy check owed before any default).
5. **Cost.** ~17 min on 4 cores (EXP-418 R took ~1000 s), ~1.1 core-h. Standing approval 12 Dec (CPU, DEV, < 1 h wall).
   Cheaper test: done (EXP-421-423).

## Result (append only, never edit the lines above)
