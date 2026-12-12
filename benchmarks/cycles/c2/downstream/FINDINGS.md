# P10 step 2: what lies downstream of the 10 fast-loop DEV gauges (11 Dec 2026)

CPU only, no GPU, DEV gauges only. One row per gauge in `downstream.csv` (asked columns first, then context), full
records in `downstream.json`, chart `downstream.png`, Spearman ranks against the G3 error in `spearman.json`. Scripts:
`downstream.py` (measures), `table.py` (CSV, chart). SPARC Live log `Flood--c2-downstream.log`. n = 10: a screen.

## Result

**Nothing downstream explains the G3 error better than the bed deficit at the gauge.**

| vs G3 error (Spearman, n) | rho | p |
|---|---|---|
| bed_deficit_m (step 1 grades) | **+0.72** (10) | 0.02 |
| hump_m (as asked: stem bed above the gauge-section lidar low) | -0.58 (10) | 0.08 |
| g3_wse_excess_300m | +0.55 (10) | 0.10 |
| min_width_m | +0.47 (10) | 0.17 |
| adverse_rise_m | +0.44 (10) | 0.20 |
| slope_break | -0.43 (9) | 0.24 |
| screen_crossings_1km / crossings_1km | +0.31 (10) / +0.17 (9) | 0.38 / 0.66 |
| width_ratio | +0.18 (9) | 0.64 |
| hump_stem_m | -0.26 (10) | 0.47 |
| outlet_dist_m | -0.04 (10) | 0.91 |

- **No downstream sill.** Below every gauge, the stem bed never climbs above its own level at the gauge by more than 0.12 m
  (`hump_stem_m`, CA), and the largest local climb anywhere in the first 1 km is 0.25 m (`adverse_rise_m`, NH). The
  high readers (NY, NH, WV, TN, MN) have no hump that the low readers lack.
- **hump_m as asked measures something else.** It is set at 5 m below the gauge at 6 of 10 sites, because the stem bed
  falls away downstream. Its value is the gap between the stem's lowest lidar near the gauge and the lowest lidar in
  the RT-3 gauge section: +0.84 (CO) and +1.23 (SD) where the section finds a lower spot than the snapped stem, and
  -0.99 at NY where it is the other way round. Its rho of -0.58 comes from those three sites, so it is a mismatch of
  where "the gauge's low" is read, not a sill.
- **Width is stream size, not a constriction.** The three low readers (CO, SD, CA) are the narrowest streams overall
  (3-11 m at the highest step), but the ratio to the width at the gauge carries no signal (rho 0.18). The narrowest
  point is 0.40-0.60 of the gauge width at CO, AL, WV and NY; WV (0.46, at 225 m) and NY (0.59, at 705 m) read
  high, but CO (0.40) reads low.
- **g3_wse_excess_300m is mostly flow depth at the highest step.** It grows with river size (TN 3.95 m, WV 2.70 m; CO 0.57
  m, SD 0.46 m), which is why it ranks with the error the way min_width does.
- **Crossings.** Road crossings within 1 km below: AL, PA, NY, TN one each (all within 80 m of the gauge); none
  elsewhere. Nothing links them to the error.

## How each column was made

- **Stem**: `../stemsnap/stems.json` for MN, NH, PA (the only three it holds); the other 7 use the same method
  (NLDI main stem snapped by least-cost path over the lidar within 80 m, `bedproxy/geo.py snap`) on the run grid's lidar.
  Oriented so the bed falls with distance. Chainage s from the stem point nearest rt1.gaugeXY (gauge 1-72 m off the
  stem; SD 72 m, NH 50 m).
- **Ground**: 3DEP 1 m bare earth (same exportImage request as `src/ingest.js`) over each G3 run's 1 m grid. Stem bed =
  lowest lidar within 3 m of the stem. The model's own bed (with its BED3 edits) is not used.
- **G3 outputs**: `grids/max_wse.f32` and `max_depth.f32` of the G3 run named in `fast/results/20261209_035239/fast.json`.
  The steps run high to low, so the maximum is the highest step (listed as `highest_step_m3s`).
- **hump_m, sill_dist_m**: highest stem bed 5 m to min(1000 m, outlet) below, minus `lidar_low_m` (bedproxy/geo.json:
  lowest lidar in the RT-3 gauge section). Context: `hump_stem_m` is the same high point against the stem bed at the
  gauge (+-5 m); `adverse_rise_m` is the largest rise above the lowest bed between the gauge and that point.
- **min_width_m, width_ratio**: G3 wetted width (max depth > 5 cm, contiguous across the stem, +-300 m) every 5 m from
  20 m to (1000 m or outlet - 20 m); ratio to the median wetted width at -10..+10 m. SD's gauge station is dry in G3
  (stem 72 m from the gauge), so its ratio is blank. Lidar channel width (cells below stem bed + 1 m) is given as
  `lidar_min_width_m` / `lidar_width_ratio` (the 1 m threshold is my choice).
- **crossings_1km**: highway (not footway, cycleway, path, steps, bridleway, pedestrian, proposed, construction) and rail
  ways that cross the snapped stem 0-1000 m below, merged within 30 m. Read from the Overpass answers already cached by
  FloodSim's server in the worktrees on this PC (no new Overpass call). Coverage is uneven (`osm_ways_in_domain`: 0 at
  SD, blank there; 9-35 at CO, MN, WV, NY, CA), so it is a lower bound. `screen_crossings_1km` gives the earlier OSM
  screen (`rating/nbi/dev-sites.json`, s along the unsnapped NHD stem) for comparison. That screen puts MN's 200th Street
  bridge at s = +22, but on the snapped stem it falls just above the gauge.
- **outlet_dist_m**: stem distance to the G3 project's "outlet section" line (7 of 10; CO, TN and CA reach the domain edge first). TN's model ends 581 m
  below the gauge, so its 1 km measures stop there.
- **slope_break**: fall per m of the stem bed fitted over 0..300 m below, divided by -300..0 m (`slope_spans` gives the
  span used: CO, WV and NY have under 300 m above the gauge in the grid; SD only 17 m, so blank). NH's upstream fit is
  negative (the bed rises toward the gauge from a pool), so its ratio is negative. TN's 17 is a near-flat upstream fit.
- **g3_wse_excess_300m**: median G3 max water surface within 5 m of the stem at 295-305 m, minus the median stem bed
  there.
- **bed_deficit_m, deficit_grade**: from `bedproxy/estcheck.json`. "measured low-flow": max-depth bed from low-flow rows
  (NY only); "measured all-flow": max-depth bed that fell back to all flows (CO, MN, WV, PA, NH); "estimated": the
  8-gauge estimate plus the step-1 correction of 0.38 m (SD, AL, TN, CA).

Data: USGS 3DEP and NLDI (public domain), OpenStreetMap (ODbL, attribution), FloodSim G3 runs (own).
