# SAT-W1, 8 Dec 2026: satellite river width vs BED-3 at the DEV gauges — FAIL

Rule (PROTOCOL.md, fixed before any image was read): Sentinel-2 median |ln(W_pred / W_measured)| < BED-3's on the same
HYDRoSWOT measurements, split by measured width < 40 m and ≥ 40 m.

| Group | Measurements (sites) | Sentinel-2 | BED-3 (ungauged) | Result |
|---|---|---|---|---|
| All | 260 (13) | 0.98 | 0.16 | FAIL |
| W < 40 m | 247 (13) | 0.97 | 0.16 | FAIL |
| W ≥ 40 m | 13 (4) | 1.16 | 0.39 | FAIL |

- **Sentinel-2 reads these rivers ~2.7× too narrow** (median ln ratio −0.98). Even with that one bias removed the spread is
  0.44, almost 3× BED-3's. Median measured width at the 18 measured sites is 5-36 m: one to three 10 m pixels, often under
  bank trees, so the water fraction is small and many dates read no water at all (e.g. 19 of 20 at 06342260, 18 of 19 at
  05454000).
- **JRC occurrence (30 m) sees no water** on the transects at any site (a 2.4 km window around the KY gauge has 3 water
  pixels). Not scored.
- **Not scored:** 5 DEV gauges have no HYDRoSWOT row; 5 more had fewer than 5 dates with water; 10265150 (5 m wide) had no
  NHDPlus flowline at the gauge, so no transect direction.
- BED-3 never trained on the DEV gauges (`../../bed3/build.py`), so 0.16 is out of sample (its national CV width error is 0.22).

Files: `satw1.json` (groups, per-site fits), `measurements.csv`, `satw1-widths.png` (left: predicted vs measured width;
right: per-site median error by measured width).
