# Cycle 2 P8 step 0: the surveyed bed at the 10 DEV gauges (10 Dec 2026)

CPU only, open data. Script `bedsurvey.py` → bedsurvey.json, bedsurvey.png.
Data:
- HYDRoSWOT (CC0), cached by BED-3, for max depth.
- USGS Water Data API channel measurements (cached), joined to rt1's field measurements for stage.
- Gage datum = rt1.datum (alt_va, NAVD88 at all ten; gauge-reach/sites.rdb).

Surveyed bed = datum + stage − max depth, median over the low-flow measurements (Q ≤ the site's 25th percentile; all
max-depth rows where fewer than 3). Where no max depth exists (AL, SD, TN, CA), the bed is stage − 1.45 × mean depth,
with 1.45 the national HYDRoSWOT median of max/mean depth. These are marked est.
True deficit = the lowest lidar in the gauge section (gauge-reach/reach.json) − the surveyed bed.
BED-3 carve = how far G13 lowered that section's low point (CO and SD from G1).

| River | G3 error | surveyed bed (m) | how (n) | lidar low | **true deficit** | G13 carve | deficit − carve | low-flow W / A |
|---|---|---|---|---|---|---|---|---|
| NY 04276842 | +1.12 | 64.56 | max depth (4) | 67.22 | **+2.66** | 0.84 | +1.82 | 11.4 m / 3.0 m² |
| NH 010965852 | +0.74 | 46.51 | max depth (5) | 47.60 | **+1.09** | 0.76 | +0.33 | 6.7 / 1.4 |
| WV 03202750 | +0.60 | 344.98 | max depth (1) | 345.67 | **+0.69** | 1.31 | −0.62 | 13.3 / 3.7 |
| TN 03431060 | +0.54 | 132.27 | est (33) | 132.71 | **+0.44** | 0.48 | −0.04 | 11.9 / 2.5 |
| MN 05063398 | +0.48 | 292.03 | max depth (11) | 293.21 | **+1.18** | 0.35 | +0.83 | 7.5 / 1.3 |
| PA 01452000 | −0.04 | 78.45 | max depth (1) | 78.65 | **+0.20** | 0.13 | +0.07 | 21.3 / 6.4 |
| AL 0242354750 | −0.12 | 130.87 | est (36) | 131.33 | **+0.46** | 0.40 | +0.06 | 7.4 / 2.5 |
| CO 09143000 | −0.29 | 2512.13 | max depth (1) | 2510.90 | **−1.23** | 0.29 | −1.52 | 6.2 / 1.4 |
| SD 06402430 | −0.34 | 1254.82 | est (20) | 1253.56 | **−1.26** | 0.41 | −1.67 | 1.5 / 0.1 |
| CA 10265150 | −0.46 | 2119.08 | est (20) | 2119.05 | **−0.03** | 0.42 | −0.45 | 4.8 / 1.5 |

Spearman(true deficit, G3 error) = **0.84** (n = 10); max-depth sites only 0.83 (n = 6). The median true deficit at
NY, NH, WV and MN is 1.14 m, and the median of (true deficit − G13 carve) there is **0.58 m**.

**Rule (written before scoring): GO if ρ ≥ 0.6 and the median (true deficit − carve) at NY, NH, WV and MN is
≥ 0.3 m. Result: GO.** Per the brief, no GPU was used in this session.

Reading it:
1. The surveyed bed confirms gauge-reach finding 2 with real depths instead of the lowest stage. Lidar sits 0.7–2.7 m
   above the surveyed bed at the four high readers. G13's BED-3 carve recovers only part of that at MN (0.35 of 1.18 m),
   NH (0.76 of 1.09) and NY (0.84 of 2.66).
   WV is the exception: G13 already carves deeper (1.31) than the survey says (0.69), and WV still reads +0.58. So WV's
   excess is not the bed (see gauge-reach: a hold-up about 200 m downstream).
2. The controls do not need more depth. At PA and AL the carve already about matches the deficit (+0.07, +0.06). At CO,
   SD and CA the lidar is at or below the surveyed bed, so any carve over-deepens them, which is why G13 failed there.
   A carve sized to the surveyed bed would leave AL, PA and CA nearly alone and deepen MN, NH and NY.
3. Caveats:
   - WV, PA and CO rest on one max-depth measurement each, and AL, SD, TN and CA on the mean-depth estimate.
   - NY's 2.66 m includes the gauge-position effect (gauge-reach finding 4: the gauge section's lidar sits 1.5 m above
     the lowest lidar within 60 m).
   - Survey dates span decades, and a bed can move.
   - A surveyed bed exists only at gauged sites, so a probe built on it is a diagnosis (does the right bed fix the
     level?), not yet a product method. The product needs a no-gauge proxy, which is still open.
4. Suggested 4-site probe (not run): G3 plus a carve at the gauge reach down to the surveyed bed on MN, NH and NY,
   with PA as the control.
