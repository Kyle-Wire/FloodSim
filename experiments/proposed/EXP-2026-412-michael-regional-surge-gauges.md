# EXP-2026-412: Michael 2018 regional surge from best track: peaks at tide gauges (DEV)  (short proposal, T2)

Model / component: regional storm-surge solve + parametric hurricane   Owner (thread): Run storm surge with our own model   Date: 12 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate branch/commit: claude/project-thread-216y9a   Flood type (FloodSim only): storm surge

1. **Question.** Can our own regional solve, driven only by NHC's best track (HURDAT2) and open bathymetry, recover
   Michael's peak water level at NOAA tide gauges better than the nearest-other-gauge edge a report would use where
   that gauge did not exist? Kills "a parametric-wind regional solve recovers the unseen peak" if it fails.

   How others do it (opened): NHC's SLOSH and the ADCIRC parametric-wind practice (Holland 1980 profile, best-track
   Vmax/pressure/radii, a boundary-layer factor, translation asymmetry). Wang, Lin & Gori (2022, JGR Atmospheres,
   132 US landfalls, ADCIRC) report eastern-Gulf peak storm-tide RMSE 0.46 m with parametric winds (bias -0.07 to
   -0.13 m). NOAA's CORA (ADCIRC+SWAN on reanalysis winds) read Panama City ~0.7 m low (EXP-408): smooth reanalysis
   winds lose a Cat-5 core; a parametric vortex keeps it.

   Competing hypotheses for last cycle's 16-39 in under-read:
   - H1 (core setup): the peak is wind setup over the shallow shelf near the radius of maximum wind; gauges and
     sensors stood outside it. A parametric regional solve recovers it (bays and open coast both improve).
   - H2 (waves): the open-coast marks carry wave setup/run-up; a still-water solve stays low there by 0.2-0.5 m while
     bays come right.
   - H3 (resolution): bay funnelling (St Andrew Bay, Apalachicola Bay) needs sub-km bathymetry; at ~1 km the bay
     gauges stay low while open-coast cells come right. Test: 1 km vs 0.5 km grid.
   - H4 (forcing shape): the best-track vortex (one Rmax, mean quadrant radii) misplaces the peak; errors flip sign
     across landfall (right side low, left side high) rather than lean one way.
2. **Prediction** (written before the first run). Gauges in the domain (Cedar Key, Apalachicola, Panama City,
   Panama City Beach; plus Pensacola, Clearwater Beach, St. Petersburg as far-field checks):
   core four median |peak miss| 0.15-0.30 m, lean low (-0.05 to -0.20 m); Apalachicola and Panama City within 0.35 m;
   peak time within 1.5 h at the core four; far-field gauges within 0.20 m. Leave-one-out gauge baseline at the core
   four (nearest OTHER complete gauge's peak): ~0.45 m. 0.5 km grid changes bay gauges by < 0.10 m (H3 false).
3. **Test.** T2, CPU, DEV (these gauge peaks were read last cycle). `node benchmarks/surge/regional/run-michael.mjs`.
   Frozen recipe (no tuning on these gauges; any later change is a new experiment):
   - Bathymetry/topography: NOAA STOFS-3D-Atlantic mesh `hgrid.ll` (NODD, public), node depths averaged into
     1/96 deg cells (~1.1 km) over 88.5-82.0 W, 26.5-31.0 N; cells with no node = land wall. Datum taken as NAVD88
     (mesh is xGEOID20B; difference a few cm, noted).
   - Clarified 12 Dec before any run (the wind line below was garbled as first written): best-track Vmax is the
     1-min 10 m wind including motion. Symmetric surface max Vs = Vmax - 0.6 Vt; gradient max Vgm = Vs / 0.9;
     B = rho_a e Vgm^2 / dP, clamped to [1, 2.5]. Surface 1-min wind = 0.9 Vg(r) rotated 20 deg inward + 0.6 Vt
     rotated 20 deg to the left of motion; stress uses that x 0.893 (10-min).
   - Track: HURDAT2 AL142018, linear in time between fixes. Holland (1980) profile; B from gradient-level Vmax and
     dP = 1013 hPa - Pc; Vmax at gradient level = (Vmax_1min - 0.6 Vtrans)/0.9 ... applied as: surface wind =
     0.9 x Holland gradient wind, rotated 20 deg inward, + 0.6 x translation rotated 20 deg (Lin & Chavas 2012 form),
     then x 0.893 for 1-min to 10-min. Rmax from the best-track RMW where given, else fitted so the profile meets the
     mean non-zero quadrant radius of the strongest reported isotach (64, else 50, else 34 kt).
   - Stress: Garratt (1977) drag, capped at 0.0025; air 1.15 kg/m3. Bottom: Manning n = 0.022 (sea) quadratic.
   - Solver: linear momentum, nonlinear continuity, Coriolis, pressure gradient, wet/dry, C-grid, explicit.
     Open boundary: inverse barometer level with Flather radiation. Spin-up from rest 9 Oct 00Z, end 11 Oct 06Z.
   - Total water level at a gauge = model surge at the nearest wet cell + CO-OPS predicted tide (NAVD) + the gauge's
     mean observed-minus-predicted over 6-8 Oct (background anomaly, pre-storm).
4. **Pass line.** At the core four gauges: median |peak miss| <= 0.30 m AND better than the leave-one-out gauge
   baseline by >= 0.0508 m (2 in). Reported beside: lean, each gauge, peak time, far-field gauges, 0.5 km grid.
   If it passes, EXP-413 (one TEST look, written now): the model's peak at the nearest wet regional cell + the same
   tide/background from the nearest gauge, against the 81 scorable Michael TEST marks of EXP-407; holds if the
   non-wave median |miss| beats the gauge edge (0.411 m) by >= 2 in AND is <= 0.30 m. SEALED stays unread.
   If it fails: drop the claim that best track alone sets the edge; H3/H4 say which input to try next.
5. **Cost.** CPU minutes (about 200k wet cells x 40k steps). Data: hgrid.ll 339 MB (NODD S3), HURDAT2 (nhc.noaa.gov),
   CO-OPS water level and predictions (api.tidesandcurrents.noaa.gov). No GPU.

**Amendment A1 (12 Dec 2026, ~19:25Z, before any storm run; only the grid build and the gauge file have been made,
no model level computed).** (1) "Node depths averaged into cells" is done as: each 1/96 deg cell = mean of 4 x 4
sub-points, each linearly interpolated inside its mesh triangle (`regional/build-grid.mjs`); a cell with any sub-point
outside the mesh is land wall. Reason: the mesh is coarse offshore (many cells hold no node) and a plain node mean
would leave holes. (2) Gauges are read at the nearest cell whose bed is below -0.5 m (always water), not "nearest wet
cell", so a gauge never reads a cell that is only briefly wet. (3) Extra gauges' series fetched by
`regional/fetch-coops.py` (data/michael-coops-series.json); no value printed or plotted before the run. EXP-411 (c)
first failed with an impulsive start (a free seiche left in a near-frictionless 4 km deep basin: 0.577 vs 0.497 m);
the test now deepens the low over 2 days and passes at 0.4973 vs 0.4973 m. No solver change.

## Result (append only, never edit the lines above)
