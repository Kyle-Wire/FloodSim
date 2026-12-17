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
17 Dec 2026 ~03:10Z, cloud CPU 4 cores, 1190 s wall (~1.3 core-h), run FLOOD-VDHURRIC-20261217-5001 (container record;
this id repeats cycle 5's because each fresh container's ~/sparc-live starts at 5001: noted for the CR-5 A9 import).
Result JSON (series dropped) and read-out B in `benchmarks/surge/results/exp424/`.

| run | Cedar Key | Apalachicola | Panama City | PC Beach | median | gain vs leave-one-out (0.587) |
|---|---|---|---|---|---|---|
| 418 R (open-water vortex) | +0.06 | -0.67 | -0.61 | -0.41 | 0.510 | 0.077 |
| 424 (land-sheltered vortex) | +0.06 | -0.67 | -0.67 | -0.42 | 0.542 | 0.045 |

**FAIL** (0.542 m). Panama City moved -0.06 m (< 0.10): by the line the bay-wind idea is dropped for the drawdown.
Prediction MISSED in sign at Panama City (up 0.2-0.5 predicted, went down) and at Apalachicola (no change, not down).
Far gauges: St Petersburg -0.15, Clearwater Beach -0.47, Pensacola -0.15.

Read-out B (forerunner, 9 Oct 00Z to 10 Oct 06Z, mean model minus observed): St Petersburg -0.20, Clearwater -0.24,
Cedar Key -0.18, Apalachicola -0.12, Panama City -0.13, PC Beach -0.12, Pensacola -0.15 m. All seven low by > 0.10 m,
spread 0.11 m: by the rule written above the forerunner deficit is basin-wide (largest on the Tampa side, away from the
track), not shelf set-up near the storm.

What it shows: making the landfall wind match the stations does not lift the bays; a weaker wind over St Andrew Bay
lowers Panama City a little (less push from the E/NE in the hours before). So the landfall drawdown is not the local
wind size, and the low bays are not an open-water-wind artefact. Two water-side items remain: (1) a basin-wide
0.12-0.24 m low level through the forerunner day at every gauge, which a 6.5 x 4.5 deg box with a level-clamped open
edge cannot make (remote Gulf set-up or the background-level rule, an input/boundary item); (2) the Panama City pass
and bay exchange at landfall. The land-sheltered wind stays in the code as an option (off), correct against stations
but with no surge gain on Michael.
Next (proposal only, paused): EXP-425, the forerunner as a boundary input: feed the box edge from a larger,
coarser Gulf-wide run (or a measured offshore level), CPU T2, before any bay physics.
