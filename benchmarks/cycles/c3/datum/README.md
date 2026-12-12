# EXP-2026-110 data: gauge datum against the lidar water return

Data only, CPU, the 23 DEV gauges of `../../c2/bedproxy/rows.csv`. The pass line is scored by the river thread in
`experiments/proposed/EXP-2026-110-gauge-datum-check.md`; nothing here judges it.

Run: `py -3 -W ignore datum.py [site ...]` -> `datum.json`, `datum.csv`; `py -3 chart.py` -> `datum.png`. Log: `Flood--river-exp110.log`.
Point clouds, DEM windows and the stem snap come from `../dempos/dempos.py` (EXP-103), imported unchanged.

## Columns
| column | how it is made |
|---|---|
| `alt_meth_cd`, `alt_meth`, `alt_acy_va_ft`, `alt_datum_cd`, `alt_va_ft` | USGS Water Data API `monitoring-locations` (altitude method, accuracy, vertical datum, altitude) |
| `datum_minus_alt_m` | rt1 `datum` minus `alt_va` x 0.3048 |
| `stage_flightstage` | `../flightstage/flightstage.json`: `stage_loc`, else `stage_fit` (rating fits read at the **NWM** flight-day flow) + rt1 datum |
| `stage_usgs_daily` | `../dempos/dempos.json` `stage`: USGS daily gage height, or the fit read at the **USGS** daily flow, + rt1 datum (window median for window gauges) |
| `stage_usgs_tile_day` | the same for the day the lidar points were flown (GPS time of the points), tile gauges only |
| `method` | `class 9, 30 m of gauge` when at least 10 class-9 returns lie within 30 m of the gauge; else the lowest decile of class-2 returns within 10 m of the snapped stem and +-30 m along it |
| `water_m`, `water_iqr_m`, `n_points` | median, quartiles and number of the returns used (m NAVD88) |
| `diff_*`, `difference_m` | `water_m` minus each stage; `difference_m` uses flightstage, and the USGS daily stage where flightstage has none (`difference_stage` says which) |
| `low_return_at_gauge_station`, `low_return_slope` | line through the lowest class-2 return per 5 m station, read at the gauge; its slope along the stem |
| `bank_offset_med_m` | vertical check: bank class-2 returns minus the 1 m DEM (as EXP-103). Subtracted only where it exceeds 1 m (Virginia, ellipsoid heights) |
| `cells_covered` | share of the 10 m cells in the 60 m square on the gauge that hold a point (a missed LAZ chunk shows up here) |

## Lidar source
15 gauges: the USGS EPT clouds of EXP-103, plus for Oklahoma `OK_WashitaRiver_14NAD83_2009` (same project as the served DEM; c2 had
left it out because it has no usable GPS day). The others have no EPT cloud and are read from the USGS LAZ tiles of the project
that made the served DEM. The server gives 20-70 KB/s, so `lazpart.py` reads only the LAZ chunks near the gauge.

## Caveats
- **No datum conversion happens.** All 23 sites are already NAVD88 in the USGS record, and the rt1 datum is `alt_va` in metres.
- **No gauge here has a map or interpolated altitude.** Every method is level, differential GPS or survey-grade GNSS (codes L, D, X, Y,
  Z), so the prediction's surveyed-against-map comparison has an empty group.
- **The stage choice matters.** NWM and USGS flows give different stages: Virginia +1.01 m against -0.12, Utah -0.48 against -0.18,
  Wisconsin -1.19 against -0.89, California -0.84 against -0.46.
- **The difference is not independent of D.** The DEM is gridded from the same returns, so a return below the stage follows
  from a low DEM whatever the cause. It cannot by itself tell a datum error from a gauge whose water stands elsewhere on the reach.
- **Steep reaches.** Rhode Island falls about 10 m in 200 m and has the opposite sign to D: the returns at the mapped gauge point
  are +3.0 m, and the stage elevation (100.1 m) is met about 70 m downstream. Colorado slopes 0.031, Missouri 0.058, South Dakota
  0.014, so tens of metres of gauge position move the result by decimetres or more. USGS coordinates are mostly map-interpolated.
- **The fallback is ground, not water.** Class-2 lows can be dry bed, or bank where water gave no return.
- **Iowa** has D = -0.545 m, so it also meets the spec's D <= -0.5 m, but is not among its six named gauges.
- **Window gauges: use `diff_usgs_tile_day`.** The window-median stage can miss the flight day: Kentucky is +0.40 m against the
  window median and -0.04 m against the day flown (North Dakota +0.29 and -0.02).

## Run (12 Dec 2026, THE-COW)
22 of 23 gauges have a lidar water level. **Nebraska 06836500** has USGS metadata and stage only: its tile was still being read at
the 2 h stop. `py -3 -W ignore datum.py 06836500` finishes it. New York and Wyoming have no USGS daily stage (no daily flow published,
and zero flow), so only `diff_flightstage` is filled there. Class-9 returns were used at VA, TN 03431060, WI, ID and KY, the ground fallback elsewhere.
The log shows three restarts: full tiles were too slow, then the chunk search was first too wide and then missed one South Dakota chunk (fixed).
