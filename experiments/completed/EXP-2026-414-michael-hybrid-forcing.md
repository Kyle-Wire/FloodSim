# EXP-2026-414: Michael regional surge with large-scale wind and pressure (ERA5) blended with the vortex  (short proposal, T2)

Model / component: regional storm-surge solve, forcing   Owner (thread): Run storm surge with our own model   Date: 12 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate branch/commit: claude/project-thread-216y9a   Flood type (FloodSim only): storm surge

1. **Question.** EXP-412 failed 0.68 m low; ~0.35-0.6 m of each miss was a coast-wide forerunner already present
   12 h before landfall that a best-track vortex alone does not make (H5). Does adding the large-scale wind and
   pressure from an open physics reanalysis (ECMWF ERA5, hourly 0.25 deg, Copernicus licence: commercial use with
   credit; NSF NCAR mirror on AWS) and spinning up from 5 Oct recover it? This is the usual "hybrid" practice for
   parametric surge forcing (vortex in the core where a reanalysis is too smooth, reanalysis outside where the vortex
   has no environment; cf. CORA's under-read core in EXP-408). Kills H5-as-fixable-by-reanalysis if E and H both miss
   the forerunner.
2. **Prediction** (before any run). Three variants, same grid, solver and scoring as 412:
   - E (ERA5 only): forerunner at 10 Oct 06Z within 0.15 m of the observed residual at >= 5 of 7 gauges; core peaks
     still low by >= 0.4 m at Apalachicola and Panama City (ERA5 too smooth in the core).
   - V (vortex only, = 412 but spun up from 5 Oct with the new anomaly rule): within 0.05 m of 412 (start time alone
     is not the cause).
   - H (hybrid): core four median |miss| 0.20-0.40 m, lean -0.05 to -0.30 m.
3. **Test.** T2, CPU, DEV gauges (seen in 412). `node benchmarks/surge/regional/run-michael.mjs ... --forcing E|V|H`.
   Frozen recipe: ERA5 10 m u, v and mean sea-level pressure, bilinear in space, linear in time, taken as 10-min
   winds (no 0.893). Vortex as 412 (10-min). Blend weight for the vortex w(r) = 1 at r <= 3 Rmax, 0 at r >= 10 Rmax,
   linear between, applied to wind components and pressure: W = w V + (1 - w) E. Before the first and after the last
   best-track fix w = 0. Run 5 Oct 00Z to 11 Oct 06Z from rest. Background = mean(observed - predicted - model surge)
   over 6 Oct 00Z - 8 Oct 00Z (replaces 412's obs - predicted, which double counts once the model itself makes surge).
   Drag, friction, grid, gauge cells as 412.
4. **Pass line.** For H, the 412 line: core four median |miss| <= 0.30 m AND beats the leave-one-out gauge (0.587 m)
   by >= 2 in. E and V are reported, no line. If H passes: EXP-413 (one TEST look, line written in 412) runs with H.
   If H fails but E carries the forerunner, the core is next (H3 bay resolution, vortex width).
5. **Cost.** CPU: three runs of ~80 min, in parallel on 4 cores. Data: ~5 MB of ERA5 read by range requests.

## Result (append only, never edit the lines above)
16 Dec 2026 (the 12 Dec runs were lost when the cloud session stopped; rerun unchanged at 6f087f9 + the
--coast-series output option, which writes extra files and changes no number). 1/96 deg grid, 5 Oct 00Z - 11 Oct 06Z,
~2400-2500 s each on one core. results/regional/michael-regional-414{E,V,H}.json, chart results/21-surge-414-hybrid-gauges.png.

| Gauge | V (vortex) | E (ERA5) | H (hybrid) | leave-one-out |
|---|---|---|---|---|
| Cedar Key | -0.65 | +0.06 | +0.06 | +0.90 |
| Apalachicola | -1.11 | -0.88 | -0.68 | -0.76 |
| Panama City | -0.76 | -0.79 | -0.62 | -0.42 |
| Panama City Beach | -0.54 | -0.38 | -0.41 | +0.42 |
| core four median abs / lean | 0.702 / -0.702 | 0.583 / -0.583 | **0.510 / -0.510** | 0.587 |
| far: Pensacola, Clearwater, St. Pete | -0.27, -0.58, -0.27 | -0.21, -0.46, -0.15 | -0.13, -0.47, -0.15 | |

**H FAILS** (0.510 m against 0.30 m; it does beat the leave-one-out gauge by 0.077 m, more than 2 in). Predictions:
- E forerunner within 0.15 m at >= 5 of 7 gauges: **missed, 0 of 7.** ERA5 makes about half of it: at 10 Oct 06Z the
  observed residual was +0.62 to +0.92 m and E gave +0.27 to +0.73 m (gap 0.19-0.40 m, every gauge low).
- E core still low >= 0.4 m at Apalachicola and Panama City: held (-0.88, -0.79).
- V within 0.05 m of 412: held at the core four except Panama City Beach (-0.54 vs -0.51); median 0.70 vs 0.68.
- H median 0.20-0.40 m: missed (0.51). Lean -0.05 to -0.30: missed (-0.51).

What was learned: the background matters (Cedar Key, the open shelf far right of the track, goes from -0.65 to +0.06
with ERA5), but two things are still short. (1) The forerunner is ~0.2-0.4 m short everywhere, before the core arrives:
inputs first (ERA5 10 m winds are known to run low in strong-wind environments; drag at 10-20 m/s; the 6-8 Oct
background window); physics after (wave setup, the Loop Current/steric level are not modelled). (2) The panhandle bay
gauges (Panama City, Apalachicola) miss the core peak by 0.6-0.7 m, and at Panama City and Panama City Beach the
vortex drives a 1-1.5 m drawdown at the eye's passage that the gauges do not show (they peaked): with 1 km cells St.
Andrew Bay and its pass are a few cells wide (H3), and the core wind direction near the gauge is sensitive to the
track position and Rmax (H4). Next: EXP-415 (inputs before physics, CPU): ERA5 wind x1.1 and x1.2, drag cap 0.0025 vs
0.003, and the 1/192 deg grid at the panhandle, each against H, prediction first. TEST look (EXP-413) waits: no
variant passes DEV.
