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
