# P10 step 1: is the estimated bed biased? (11 Dec 2026)

Yes. At the 15 DEV gauges that have measured maximum depth, the estimate (stage - 1.45 x mean depth, low-flow rows,
exactly as used for the 8 estimated gauges) puts the bed **0.38 m too high** (median; mean 0.35, IQR 0.13 to 0.50,
range -0.05 to 1.01; 13 of 15 high). Script `estcheck.py`, numbers `estcheck.json`, chart `estcheck.png`. CPU only,
same sources and filters as `geo.py` and ../bedsurvey; DEV gauges only.

## Where the offset comes from

| comparison (estimated bed - measured bed, median of the 15) | m |
|---|---|
| estimate on low-flow rows (Q <= q25), K = 1.45, as used | **+0.38** |
| same, with each site's own max/mean ratio (median K = 1.41, from its HYDRoSWOT rows) | +0.31 |
| estimate on all flows | +0.28 |
| estimate on rows above q25 only | +0.15 |
| **same rows**: K x mean depth against max depth, on HYDRoSWOT rows that have both | **-0.03** |
| low-flow estimate from HYDRoSWOT rows only (4 gauges have any) | +0.01 |
| low-flow estimate from channel-measurement rows (width/area) | +0.38 |

- **The 1.45 ratio is not the problem.** On the same measurements, 1.45 x mean depth matches max depth within 3 cm
  (median), and swapping in each site's own ratio removes only 7 cm of the 38.
- **The rows are.** The measured bed is the median of stage - max depth over HYDRoSWOT rows. At 11 of 15 gauges fewer
  than 3 of those are low flow, so it falls back to all flows: the median measurement behind it is at 9 x q25.
  The estimate uses the low-flow rows, which are almost all USGS channel measurements (mean depth = area / width;
  only 47 of 475 low-flow rows across the 15 are HYDRoSWOT, and 1 of 211 across the 8). So the two methods use
  different measurements, mostly at different flows and probably at different sections: low-flow wading
  sections are often riffles, shallower than the cableway or bridge section used at higher flow.
- **Stage.** Both use gage height at the measurement: HYDRoSWOT `stage_va` and the measurement's `gh`, on the same
  datum (rt1.datum). No stage mismatch was found.

So "measured" is not clean truth either: it is mostly a higher-flow, possibly scoured or different-section bed. For
the lidar deficit, which bed is right depends on which section the model's cross-section stands for. That is not
settled here.

## Corrected deficits for the 8 estimated gauges

The offset is consistent in sign but not tight (IQR 0.38 m wide). Corrected = estimated deficit + 0.38 m (band =
+0.13 to +0.50):

| gauge | estimated | corrected | IQR band |
|---|---|---|---|
| Rhode Island 01115276 | -0.95 | -0.58 | -0.83 .. -0.45 |
| Alabama 0242354750 | 0.46 | 0.84 | 0.59 .. 0.96 |
| Tennessee 03431060 | 0.44 | 0.82 | 0.56 .. 0.94 |
| South Dakota 06402430 | -1.26 | -0.88 | -1.14 .. -0.76 |
| Nebraska 06836500 | 0.83 | 1.21 | 0.96 .. 1.34 |
| Oklahoma 07326000 | 0.29 | 0.67 | 0.42 .. 0.79 |
| Wyoming 09258050 | -0.20 | 0.18 | -0.07 .. 0.31 |
| California 10265150 | -0.03 | 0.35 | 0.10 .. 0.48 |

The correction moves the estimated group's median from 0.13 to 0.51 m and its mean from -0.05 to 0.33 m, against 0.97
and 0.87 m at the 15 measured gauges. It closes about 40 % of the mean gap. Rhode Island and South Dakota stay
negative: there the estimated bed sits above the lowest lidar in the gauge section (low-flow stage is 1.2 to 1.4 m above lidar
low). That points to the lidar low (a pool or a different section), not the bed formula. rows.csv is unchanged;
the corrected values are in estcheck.json (`deficitCorrected`).
