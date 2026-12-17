# EXP-2026-120 independent verification: Pennypack Creek 01467048 (DEV), run 2026-12-16_004508

Scored once, 16 Dec 2026, by the independent verifier subagent. Code: written fresh in Python (`/tmp/verify120/verify.py`, not in
the repo). No FloodSim code was imported or run. I read `benchmarks/rating/rt2/score.mjs` and `src/steady.js` only for the
definitions. I opened no TEST gauge. From `c5/inventory/gauges.json` I read only the bucket field: 01467048 is DEV.

## Verdict

**EXP-2026-120: NO VERDICT.** Sicklerville (01410784) was not run, so only 1 of the 2 sites the pass line needs is scorable.

| Pennypack | points | readable | median e (m) | range (m) | in band80 [-0.359, +2.134] | in band50 [+0.24, +1.22] | prediction +0.3 to +1.5 |
|---|---|---|---|---|---|---|---|
| (a) direct measurements >= Q2/2 | 1 | 0 | none | none | not scorable | not scorable | not scorable |
| (b) 27 clean annual peaks | 27 | 13 | **+1.433** | +1.381 to +1.674 (mean +1.467) | yes | **no** (0.21 m above) | hit (0.07 m inside the top) |

Every readable peak has the model high by 1.38 to 1.67 m, and all 13 lie above band50. The peak flows are rating-based
(USGS converted them from stage), so (b) is not an independent measurement of flow.

## Method

1. **Steps, recomputed from the raw files.** For each step's window ([0, 350], [350, 700] and [700, 1050] min, the fill excluded), I took the
   gauge readings in its last 10 min. Each reading's level is the median of the wet cells with `distM <= 50` in
   `gauge_cells.json` (45 cells). The step level is the last reading. The gauge-section and outlet-section flows come from the change
   in cumulative net volume over the last 10 min in `lines.json`. outletShare = outlet flow / inflow.

   | step | qIn | qGauge | qOutlet | outletShare | z (m) | drift | scored |
   |---|---|---|---|---|---|---|---|
   | 1 | 227.384 | 212.177 | 209.143 | 0.9198 | 11.517 | 0 mm, 8 readings | **no** (outflow differs from inflow by more than 5 %) |
   | 2 | 120.095 | 118.415 | 118.416 | 0.9860 | 10.634 | 0 mm, 8 readings | yes |
   | 3 | 63.430 | 63.541 | 63.572 | 1.0022 | 9.927 | 0 mm, 10 readings | yes |

   All three steps agree with `levels.json` and `p3-tools.json` to the last digit given (z, qGauge, outletShare). Step 1
   is not used for scoring or for interpolation.
2. **Observed level** = gh + datum, with datum = 6.46176 m (`rt1.json`) for both kinds.
3. **Model level at a point's flow:** linear in ln q between step 3 and step 2. Each step's level sits at its
   **gauge-section flow**, as score.mjs places it (63.541 and 118.415 m³/s). A point is readable only inside
   [63.541, 118.415]. Nothing is extrapolated.
4. **High-flow points:** direct measurements with q >= Q2/2, where Q2 = 4275 cfs = 121.05 m³/s and Q2/2 = 60.53 m³/s. That
   leaves 1 of the 104 measurements. The other set is the 27 peaks in `rt1.json` `peakref.peaks`.

**Where my method differs from score.mjs:**
- (i) The brief gave the range as [63.4, 120.1], which are the inflows. I used the gauge flows as the primary rule. As a
  sensitivity, I placed the steps at their inflows instead. That makes 14 peaks readable (1991-08-09 at 119.50 m³/s joins),
  with median +1.418 m, still inside band80, outside band50, and a prediction hit.
- (ii) score.mjs would read a flow between the top step's gauge flow and its inflow on the line through the two top steps.
  I do not, because that is extrapolation.
- (iii) I compute no eNet (rating-uncertainty shrinkage), no verdict thresholds and no reference scatter. These are raw e
  values only.

## Counts: why points are not readable

- **Direct (1 of 1 not readable):** 2018-12-21, q = 63.4297 m³/s (2240 cfs). It sits 0.17 % below step 3's gauge flow and
  0.0005 % below its inflow (63.43, rounded from the same flow). So the only direct high-flow point is just outside the
  stepped range under either placement. *Diagnostic only, not scored:* read at the step 3 level, e = +1.286 m.
- **Peaks (14 of 27 not readable):**
  - 1 below the range: 2002-06-07, 63.4297 m³/s, the same flow as the direct point. Diagnostic at step 3: e = +1.350 m, not scored.
  - 1 in the gap between step 2's gauge flow and its inflow: 1991-08-09, 119.50 m³/s.
  - 12 above step 2, from 122.6 to 227.4 m³/s. These would need step 1, which is not scored.

## Datum evidence

- Peak "stage" is a NAVD88 elevation, not a gage height. `screen/peakref.mjs` writes `stage_navd88 = gh_ft x 0.3048 + datum`,
  where datum = USGS site altitude x 0.3048. `screen/peakref.json` for 01467048 has `datumM` 6.462. Every peak's
  `stage_navd88` equals its `gh_m` + 6.46176 to 1 mm (for example 1989-10-20: 1.9812 + 6.46176 = 8.443). These values equal the
  `stage` values in `rt1.json`.
- The rt1 datum 6.46176 m is 21.2 ft x 0.3048. That is the same altitude the peaks use, so both kinds share one datum.
- The site's vertical datum is NAVD88: `screen/screen.json` meta for 01467048 has datum NAVD88 and accuracy 0.07 ft, which
  matches `datumAcyM` 0.0213 m. The screen refuses sites in NGVD29.
- The model levels share that datum. They come from the 3DEP lidar DEM (DE_DelawareValley_HD_2015, PA_17County_D24; 3DEP
  publishes in NAVD88; I did not open the 3DEP metadata). As a check, the lowest measured water level (gh + datum) is 7.21 to
  7.24 m. The lowest lidar near the gauge is 7.18 m, the model bed within 50 m has min 7.19 m and median 7.28 m, and
  lidarAtGauge is 7.26 m. Low water sits at about the lidar bed, with no offset near the 0.3 m NGVD-NAVD shift.

## Caveats

- **One scorable site:** this decides nothing for the region. **Zero** direct points are readable, so Pennypack's score
  rests only on rating-based peak flows. A peak's flow is a rating read of its own stage. A model high by about 1.4 m at
  a given flow is therefore against USGS's rating at that time, and rating shifts between years add to the scatter. For
  example, 1991 at 119.5 m³/s reads 0.21 m lower than 2008 at 118.4 m³/s.
- **Step placement:** step 3 was set at the direct point's flow. The gauge section passed 0.17 % more than the inflow, which
  pushed that point just outside. A clamp within 0.5 % (score.mjs's diagnostic `inclusive` mode) would give it e = +1.286 m.
  That value is outside band50 and inside the prediction. It is not part of the score here.
- **Band50 and the prediction:** the peak median misses band50 by 0.21 m and hits the prediction by 0.07 m. Each of the 13
  readable peaks is above +1.22 m. The 12 highest peaks, which need step 1, are unscored.
- **Interpolation:** with only 2 steps, the line in ln q cannot show any curvature in the model rating between 63.5 and 118.4 m³/s.

## Files

- `residuals.csv`: 28 rows (1 direct, 27 peaks). Columns: site, kind, time, q (m³/s), observed_m, model_m, e_m, readable.
  model_m and e_m are blank where the point is not readable.
- `residuals.meta.json`: the physlib-residual-table/1 sidecar. Bucket DEV, group column `site`, y_def "model minus observed
  water level; positive = model high", unit m, and the inputs built from measurements (q, observed_m, readable) flagged
  `uses_obs`.
- `e-vs-q.png`: e against q, with band80 and band50 shaded, the step flows marked and the 2 diagnostic points drawn hollow.
