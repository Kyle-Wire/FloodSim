# Cycle 2: the creek at each DEV gauge (G3 runs)

Made 2026-12-09T16:58Z by `reach.mjs` (CPU). Section = rt1.sections.gauge through the gauge, sampled every 0.5 m; model ground =
the run's carved bed where wet (max_wse − max_depth), raw 3DEP lidar where dry. Measured W, A, V = the USGS field measurement (channel
measurements) of each scored high-flow point, median ratio over those points. "At measured level": the model section's area below the measured
water level (is the model channel big enough to carry the flow at the right level?). "At model level": area below the model's own level.
V_model = Q / A at the model level. Bed deficit = lowest ground in the section − lowest measured stage (negative: the measured water has been
below the model's ground). Slope ratio = model water-surface slope / lowest-ground slope over 200 m below the gauge.

| Site | G3 error (m) | A_model/A_meas at measured level | A_model/A_meas at model level | W_model/W_meas | V_model/V_meas | datum | bed deficit model / lidar (m) | gauge → outlet (m) | WSE/ground slope 200 m |
|---|---|---|---|---|---|---|---|---|---|
| MN 05063398 **(high)** | +0.48 | 0.32 | 0.72 | 1.37 | 1.39 | NAVD88 | +0.54 / +0.54 | 2505 | 0.04 |
| WV 03202750 **(high)** | +0.60 | 1.35 | 1.93 | 4.30 | 0.52 | NAVD88 | -0.03 / -0.03 | 2082 | 4.61 |
| NH 010965852 **(high)** | +0.74 | 0.74 | 3.45 | 7.33 | 0.29 | NAVD88 | +0.67 / +0.67 | 2033 | — |
| TN 03431060 **(high)** | +0.54 | 0.71 | 0.94 | 1.38 | 1.08 | NAVD88 | +0.23 / +0.23 | 3726 | 1.37 |
| NY 04276842 **(high)** | +1.12 | — | 0.42 | 1.90 | 2.52 | NAVD88 | +1.72 / +1.72 | 2026 | 1.32 |
| CO 09143000 | -0.29 | 12.17 | 9.15 | 2.56 | 0.11 | NAVD88 | -1.61 / -1.61 | 2040 | 0.70 |
| SD 06402430 | -0.34 | 24.57 | 15.71 | 4.60 | 0.07 | NAVD88 | -1.22 / -1.22 | 2075 | — |
| AL 0242354750 | -0.12 | 1.05 | 0.92 | 1.16 | 1.08 | NAVD88 | +0.03 / +0.03 | 2342 | 0.44 |
| PA 01452000 | -0.04 | 0.64 | 0.64 | 0.54 | 1.56 | NAVD88 | -0.12 / -0.12 | 2849 | 0.18 |
| CA 10265150 | -0.46 | 2.46 | 0.84 | 2.04 | 1.19 | NAVD88 | -0.43 / -0.43 | 2057 | 1.25 |

| Column | Spearman ρ with G3 error (n) |
|---|---|
| A_model/A_meas (at measured level) | -0.58 (9) |
| A_model/A_meas (at model level) | -0.28 (10) |
| W_model/W_meas | 0.07 (10) |
| V_model/V_meas | 0.3 (10) |
| bed deficit, model ground (m) | 0.84 (10) |
| bed deficit, lidar (m) | 0.84 (10) |
| gauge→outlet (m) | -0.15 (10) |
| WSE/ground slope ratio | 0.45 (8) |

High readers = MN, WV, NH, TN, NY (G3 error +0.48 to +1.12 m). Spearman over 10 sites is a pointer, not a test.
