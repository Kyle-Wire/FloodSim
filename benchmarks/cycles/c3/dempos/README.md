# EXP-2026-103 data: DEM position against the flight-day water (R1) and the point-cloud detector

Data only. Pass/fail is scored by the river thread in `experiments/proposed/EXP-2026-103-dem-position.md`; nothing here
judges it. T1, CPU on THE-COW, the 23 DEV gauges of `../../c2/bedproxy/rows.csv` only (no TEST rt2 result was opened).

Run: `py -3 -W ignore dempos.py [--r1-only] [site ...]` -> `dempos.json` (one record per gauge, with the 41 per-station rows
of the detector) and `dempos.csv` (same, without the per-station rows). HTTP responses are cached in `.cache/` (ignored by
git); the 1 m DEM windows, NLDI flowlines, EPT index and the cloud nodes already read in cycle 2 are taken from the c2
bedproxy cache (`FloodSim-c2/benchmarks/cycles/c2/bedproxy/.cache`) when present, with the same keys, so the inputs are the
ones cycle 2 used. SPARC Live log: `Flood--river-exp103.log`.

## Inputs
- `rows.csv`: `lidar_date`, `lidar_date_how` (flight day from EPT GPS times, or a WESM collection window), `q_flight_nwm`, `comid`.
- `estcheck.json`: `lidarLow`, the 1 m DEM low on the RT-3 gauge section (same number EXP-101 used).
- `benchmarks/rating/rt2/results/<id>.rt1.json`: `datum`, `measurements` (q m3/s, gh m), `bankfull.W`, `gaugeXY`, `zone`, `comid`.
- c2 `geo.py`: the stem snap (cheapest path over the DEM within 80 m of the NHD main stem, smoothed, resampled at 1 m), the
  DEM window (3DEP ImageServer, 1 m, 1.4 km square around the gauge, as `src/ingest.js` requests it) and the EPT cloud name
  per gauge (`geo.json` field `ept`, the cloud whose GPS times gave the flight day). Functions copied unchanged.

## Columns, part R1 (USGS flight-day stage)
| column | how it is made |
|---|---|
| `r1_kind` | `flight day` (one date) or `window` (WESM collection window; the values are medians over every day in it) |
| `r1_dates` | the date or `start..end` from rows.csv |
| `q_nwm` | rows.csv `q_flight_nwm` (m3/s), unchanged |
| `q_usgs` | USGS Water Data API `daily` collection, parameter 00060, statistic 00003 (daily mean), ft3/s x 0.0283168; median over the window for `window` rows |
| `n_days_q`, `n_days_gh` | number of daily values found for 00060 / 00065 |
| `stage` | if daily mean gage height (00065) is published: gh (ft x 0.3048, median over the window) + rt1 `datum`. Otherwise a straight fit of measurement stage (gh + datum) on ln(Q) over the rt1 field measurements with Q within x3 of `q_usgs` (>= 4 needed, >= 3 distinct flows), evaluated at `q_usgs` |
| `stage_how`, `fit_n`, `fit_rmse` | which of the two; for the fit, the number of measurements and the residual RMSE (m) |
| `lidarLow` | estcheck.json |
| `D_usgs` | `lidarLow - stage` (m); + = DEM low above the water |

The datum is the rt1 datum (current gauge datum). A datum change between the flight and today is not corrected for.

## Columns, part detector (EPT point cloud against the 1 m DEM)
Stations every 5 m from -100 to +100 m along the snapped stem, 0 = the stem point nearest the rt1 gauge (41 stations). Each
point and DEM cell is assigned to its nearest stem point (within +-150 m of the gauge); it belongs to a station if that stem
point is within +-2.5 m of the station and its distance to the stem is <= half the rt1 bankfull width.

| column | how it is made |
|---|---|
| `ept` | the cloud (s3 usgs-lidar-public, read over https) |
| `half_width_m` | rt1 `bankfull.W` / 2 |
| `gauge_off_stem_m` | distance from the rt1 gauge point to the snapped stem |
| `stations[]` | per station: `n_pts` (class 2 + 9 points), `low_pt` (lowest of them), `low_cls`, `dem_low` (lowest DEM cell, centre inside the strip), `diff` = `low_pt - dem_low` |
| `diff_median_m`, `diff_min_m`, `diff_p25_m`, `diff_p75_m` | over the stations that have both a point and a DEM cell |
| `share_below_-0.30` | share of those stations with `diff` <= -0.30 m |
| `n_no_return` | stations with no class 2 or 9 point inside the strip (a no-return gap) |
| `n_dem_missing` | stations with no finite DEM cell inside the strip |
| `density_all_per_m2`, `density_2_9_per_m2` | points in the whole strip (41 stations, 205 m x bankfull W), all classes / classes 2+9 |
| `n_class9_in_strip`, `classes_in_strip` | class counts in the strip (many projects do not classify water as 9) |
| `bank_offset_med_m`, `bank_offset_iqr_m`, `bank_n` | vertical check of the cloud against the DEM: class 2 points 5-25 m outside the strip (same stations) minus the DEM cell they fall in. The EPT clouds carry no vertical SRS (`ept.json` srs.vertical is empty), so this is the evidence that the cloud and the DEM share a vertical datum and units |
| `diff_median_bankcorr_m`, `diff_min_bankcorr_m` | the two statistics minus `bank_offset_med_m` |

`chart.py` draws `dempos.png` (left: D_usgs beside EXP-101's D at the NWM flow, `../flightstage/flightstage.json` `D_loc`;
right: detector median and min, bank-offset corrected). No pass lines are drawn.

## Run (11 Dec 2026, THE-COW, Windows Python, 94 s)
All 23 gauges ran without an error. The USGS flight-day daily values are `Approved` (field `q_usgs_approval`).

## Gauges that could not be done, and caveats
- **R1, New York 04276842:** no USGS daily discharge or gage height is published for 2015-04-29. The daily record in the
  Water Data API stops on 2014-10-13 and nothing is published through 2015-12-31 (checked by querying that span), so no
  `stage`, no `D_usgs`.
- **R1, Wyoming 09258050:** the USGS daily mean flow on 2020-08-18 is 0 and no gage height is published, so the ln(Q) fit
  cannot be read (no stage, no `D_usgs`). NWM had 0.05 m3/s.
- **R1, gage height:** only the four window gauges AL, ND, SD, NE publish daily mean gage height; every flight-day gauge uses
  the ln(Q) fit (RMSE 0.015-0.132 m; largest VA 0.132, OK 0.127 window). No gauge lacked the 4 measurements the fit needs.
- **R1, window rows:** medians over long windows (SD 783 days, OK 109, KY 438, ND 379), not a flight-day value.
- **Detector, 9 gauges without a cloud:** PA, AL, KY, MN, ND, SD, NE, OK, CO (the collection-window gauges): c2 found no
  published USGS EPT cloud for their work unit. These have R1 only.
- **Detector, Virginia 01672500:** the cloud sits 32.49 m below the DEM on the banks (IQR -32.53 to -32.45): its Z is on the
  ellipsoid, not NAVD88 (the EPT carries no vertical SRS). Only the `_bankcorr` columns are meaningful there.
- **Detector, Idaho 13047600:** the bank check is loose (median -0.31 m, IQR -0.66 to +0.39 m; steep banks 5-25 m off the
  stem). The bank-corrected values (+0.28 median) and the raw values (-0.03 median) disagree; neither is preferred here.
- **Detector, class 9:** only TN 03431060, VA, WI, MO and ID classify water (class 9) in the strip; elsewhere the lowest point is
  class 2. Stations with no class 2/9 return: TN 03431060 9 of 41, RI, WV, IA 2, TN 03565500, WI 1, others 0.
