# P10 step 3: rating slope and input checks, 10 fast-loop DEV gauges, G3 runs (11 Dec 2026)

CPU only, no GPU, DEV only. `ratingslope.py` -> `ratingslope.json`; `table.py` -> `ratingslope.csv`, `ratingslope.png`.
SPARC Live log `Flood--c2-ratingslope.log`. n = 10: a screen.

"Measured" level at a step flow = a straight fit of the field measurements' stage on log2(Q) (`rt1.measurements`,
gage height + `rt1.datum`, as `benchmarks/rating/score.mjs` reads them), using the measurements within a factor 2 of the
step range (all 10 sites had at least 4 there with a 1.2x spread). The USGS rating tables could not be used: the NWIS
`get_ratings` service answers 403.

## Results

| site | G3 err | model m/doubling | measured | ratio | step errors (low -> high flow) | err/doubling | shape |
|---|---|---|---|---|---|---|---|
| CO 09143000 | -0.29 | 0.25 | 0.12 | 2.07 | -0.34 -0.27 -0.17 | +0.13 | rising |
| SD 06402430 | -0.34 | 0.05 | 0.06 | 0.87 | -0.30 -0.37 -0.32 | -0.01 | flat |
| **AL 0242354750** | -0.12 | 0.65 | 1.71 | **0.38** | **+0.23 +0.05 -0.13** | **-1.06** | falling |
| MN 05063398 | +0.48 | 0.31 | 0.16 | 1.92 | +0.44 +0.49 +0.56 | +0.15 | rising |
| WV 03202750 | +0.60 | 0.90 | 0.98 | 0.91 | +0.64 +0.50 +0.51 | -0.09 | falling |
| PA 01452000 | -0.04 | 0.51 | 0.52 | 0.99 | -0.03 -0.04 -0.03 | -0.01 | flat |
| NY 04276842 | +1.12 | 0.34 | 0.23 | 1.47 | +1.07 +1.11 +1.22 | +0.11 | rising |
| NH 010965852 | +0.74 | 0.52 | 0.52 | 0.99 | +0.74 +0.72 +0.74 | -0.00 | flat |
| TN 03431060 | +0.54 | 0.88 | 1.41 | 0.63 | +0.84 +0.69 +0.52 | -0.53 | falling |
| **CA 10265150** | -0.46 | 0.15 | 0.23 | **0.68** | **-0.42 -0.53 -0.58** | -0.07 | falling |

("Flat" = the error changes by less than 0.10 m across the step range.)

1. **The model's rating slope is right at 4 sites** (SD, WV, PA, NH, within 15 %). At those
   sites the error is a near-constant offset (NH +0.74 at all three steps, PA -0.03): a level or bed offset, not a
   conveyance-shape fault.
2. **Too steep at CO and MN (about 2x) and NY (1.5x).** MN and NY read more high as flow rises (MN +0.44 to +0.56, NY +1.07 to +1.22).
3. **Too flat at AL, TN and CA.** The model rises 0.4-0.7 times what the gauge does per doubling.
   - **AL**: the error changes sign inside the step range (+0.23 at 33 m3/s, -0.13 at 42 m3/s). The step span is only 1.26x,
     and the measured slope rests on 4 measurements from 2 visits (2016 at 33 m3/s, 2011 at 42 m3/s), so a rating
     shift between those years could explain it as well. The scored G3 error (-0.12) uses the 2011 visit only: the 2016
     one sits 0.004 m3/s below the lowest step and is dropped (the inclusive-bound scorer edge case already noted for TN).
   - **TN**: wide floodplain at these flows (200 wet gauge cells); the model's high reading falls from +0.84 to +0.52.
4. **Datum: no problem at any site.** `rt1.datum` (USGS Water Data API monitoring-location altitude, as
   `benchmarks/rating/build.mjs` reads it) equals the NWIS site listing's `alt_va` (all NAVD88) to the millimetre at all 10
   (`datum_diff_m` 0.000). The stated datum accuracy is 3-58 mm.
5. **Gauge position: CA reads its level 38-60 m downstream of the gauge.** The gauge is a flume ("HOT C A FLUME NR MAMMOTH
   LAKES"). The lidar under the cells nearest the gauge point (5 nearest, 6-8 m away) is 2120.53 m, *above* the measured
   water level at the top step (2120.19 m). So none of the cells within 37 m is wet, and all 21 wet cells the score uses lie 38-60 m away
   in the channel below, on a 1 % slope. The G3 water surface on the snapped stem at the gauge station is 2119.95 m, 0.34 m
   above the scored 2119.61. Read there, CA's top-step error would be about -0.24 m instead of -0.58 m. The flume itself
   (a raised control) is probably not in the lidar. Both are mapping and structure questions, not roughness.
   - **NY**: the gauge cells span 2.2 m of water surface (66.8-69.0) on a steep reach (2.7 m fall over 120 m). The cells
     within 15 m of the gauge station read 0.23 m below the scored median. NY's error would still be about +0.9 m.
   - Elsewhere the near-station level is within 0.06 m of the scored one (`station15_minus_scored_m`).
6. **Inflow vs gauge area: one flag.** At 8 sites the inflow point is on the gauge's own NHDPlus COMID. At WV the
   inflow COMID drains 97 % of the gauge's. At **NY** it drains 82 % (118.6 of 145.2 km2), so about 27 km2 joins between the
   inflow and the gauge. NLDI lists no separate tributary flowline within 3 km, so it may be local inflow along the reach.
   The model puts the gauge's whole flow in at the inflow, so the flow at the gauge is right either way. NHD areas run 1-9 %
   above the USGS drainage areas.
7. **Roughness (rebuilt, not read from the run).** In G3 the channel footprint within 300 m of the gauge is n 0.035 at
   all 10 sites (land cover gave it 0.04-0.12). Floodplain median n is 0.04 (MN), 0.045 (AL, PA), 0.07 (SD), 0.10 (NH, TN,
   CA) and 0.12 (CO, WV, NY). The high readers include both smooth (MN) and rough (WV, NY, NH) floodplains, so no single
   floodplain n explains them.

## Columns and methods (`ratingslope.csv`)
- `model_m_per_doubling`: fit of the 3 G3 step levels (score `levels[].z`) on log2(q). `meas_*`: the measured fit, with
  `meas_n`, `meas_q_range`, `meas_fit_rmse_m`. `slope_ratio` = model / measured. `step_errors_m` = model step level minus
  the measured fit at that q. `err_per_doubling` = their slope. `scored_err_per_doubling` = slope of score.mjs's own
  per-measurement errors where 3 or more with a 1.2x spread exist.
- `datum_m` (rt1), `nwis_alt_ft` and `nwis_alt_datum` (NWIS site service), `datum_diff_m`.
- `gauge_off_stem_m`: gauge to the snapped stem (stemsnap stems for MN, NH, PA; same snap for the rest).
  `gauge_cells_stem_s_m` = min/median/max stem chainage of the score's gauge cells. `wet_cells_min_dist_m` = nearest
  wet cell at the top step. `ground_nearest5_cells_m` = lidar under the 5 cells nearest the gauge point.
  `g3_wse_up60/stem0/dn60_m` = G3 maximum water surface (= the top step) on the stem at -60, 0, +60 m.
  `level_cells_station15_m` = median of the wet gauge cells within 15 m of the gauge station along the stem.
- `area_nhd_*`: NHDPlus basin area (NLDI basin polygon, geodesic area) of the gauge COMID and of the COMID at
  `rt1.inflowAt`. `tributary_flag` = 1 if the inflow drains less than 95 % of the gauge.
- n: G3 sets the bankfull footprint to n 0.035 wherever the NLCD table gave more (`app/map.js`, G3). Rebuilt here with the
  NLCD 2021 WMS, the `src/terrain.js` table, and a footprint of `rt1.bankfull.W` around the snapped stem (the build
  sizes it per station along the NHD stem, so cell sets differ slightly). Road cells (n 0.016) are not rebuilt.
  Floodplain = G3 wet cells (max depth > 5 cm) within 300 m outside the footprint.

Data: USGS Water Data API, NWIS site service, NLDI/NHDPlus (public domain), 3DEP (public domain), MRLC NLCD 2021 (public
domain), FloodSim G3 runs (own).
