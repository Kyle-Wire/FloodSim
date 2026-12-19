# FloodSim/EXP-2026-146 T0: lidar flight dates and DEM channel low at the 4 Northeast gauges

CPU only, no GPU, nothing scored. Runs FLOOD-PHL-20261219-0016 (first pass; channel low failed at two gauges that sit more
than 30 m off the stream line) and -0017 (this file). Script `flightdepth146.py`, which reuses the functions of
`benchmarks/cycles/c2/bedproxy/geo.py` unchanged: the 3DEP 1 m ImageServer the projects are built from, the served-DEM ->
WESM work-unit match, the EPT lidar points' GPS times at the gauge, and the NLDI stem snapped to the lidar channel.

| Gauge | Bucket | 3DEP project at the gauge (served DEM) | WESM collection window | Flight at the gauge | DEM channel low (m NAVD88) |
|---|---|---|---|---|---|
| 01467048 Pennypack | DEV | PA_17County_D24 (QL1, 7 work units, none placed) | 2024-04-14..2025-04-02 | **not found**: this project is not published as EPT; the only EPT cloud at the gauge is the older Delaware Valley 2015 one | 7.161 |
| 01480015 Red Clay | spent TEST, diagnostic only | Sandy_Supplemental_DE_and_MD_QL2_LiDAR, work unit DE_Snds_2013 | 2013-12-17..2014-04-06 | 2014-04-06, 14:47-15:08 UTC (10,391 points within 25 m) | 1.922 |
| 01408029 Manasquan | spent TEST, diagnostic only | NJ_NE6County_B23 (QL1, 3 work units, none placed) | 2023-04-13..2025-04-09 | **not found**: not published as EPT; EPT clouds at the gauge are older (ARRA-NJ 2010, NJ SdL5 2014) | 1.651 (1.635 3x3) |
| 01410784 Sicklerville | DEV | Delaware_Valley_High_Density_QL2_LiDAR_BAA, work unit DE_DelawareValley_HD_2015 | 2015-04-12..2015-05-23 | 2015-04-22, 02:01-02:18 UTC (10,601 points within 25 m) | 35.520 (35.487 3x3) |

- Flight date: from the adjusted GPS times of the EPT points within 25 m of the gauge (the cloud is published under another
  name; its dates fall inside the work unit's WESM window). Where the served project has no EPT cloud, only the WESM window is
  given: it is a year or more wide and does not stand for a flight day.
- DEM channel low: minimum of the 1 m DEM on the snapped stream line, +-30 m along it from its point nearest the gauge (gauge
  offsets from the line: 15.7, 27.5, 36.4, 34.3 m). The 3x3 value takes each point's 3 x 3 neighbourhood minimum.
- **Flight-day stage and flow (run FLOOD-PHL-20261219-0022, after Kyle's OK on 19 Dec)**, for the two gauges with a flight day,
  USGS IV within the flight span at the gauge +- 1 h, approved data (qualifier A), datum from the site service (NAVD88):
  Red Clay (spent TEST, diagnostic only) 2014-04-06: stage 2.131 m NAVD88, flow 2.92 m3/s, flight-day depth over the DEM
  channel low 0.21 m. Sicklerville (DEV) 2015-04-22: stage 35.680 m, flow 3.40 m3/s, flight-day depth 0.16 m. Pennypack and
  Manasquan: no flight day, so not pulled. The USGS channel measurements (405 at Red Clay, 226 at Sicklerville; width, area,
  velocity, feet units as published) are in `channel_survey`; HYDRoSWOT bulk rows are not on THE-COW.
- Only two gauges have a flight day (Red Clay, Sicklerville), so a flight-day depth can be had at two of the four at most.

## A1 (c): regional bankfull depth and the DEM's channel depth below bank (`bankfull146.json`)

Runs FLOOD-PHL-20261219-0018 (gauge-section ground, `ground146.mjs`, CPU SwiftShader) and -0020 (bank rule, `bank146.py`).
No gauge level, no water surface, no comparison with e.

**Regional curves: not done.** pubs.usgs.gov refused the automated reader (403) for Cinotto 2003 (WRIR 03-4014) and
Krstolic & Chaplin 2007 (SIR 2007-5162), and no PDF was downloaded, so D_bf, its band, W_bf and the carve are empty. The
coordinator's fallback (Clune, Chaplin & White 2018, SIR 2018-5066) was not opened here either, so it is not used.

**DEM part, done at all four**, with the rule fixed in c3ea695 on each project's own 2 m solver bed along its gauge section
(W_bf = 30 m since no curve width was read; 20 and 50 m change little):

| Gauge | Drainage area (km²) | Channel low (m) | Left / right bank (m) | Depth below bank (m), W_bf 20 / 30 / 50 |
|---|---|---|---|---|
| 01467048 Pennypack (g100) | 129.0 | 7.235 | 9.580 / 11.344 | 2.345 / 2.345 / 2.345 |
| 01480015 Red Clay (held) | 135.7 | 1.966 | 5.914 / 7.268 | 3.861 / 3.949 / 3.949 |
| 01408029 Manasquan | 163.9 | 1.696 | 12.299 / 3.658 | 1.962 / 1.962 / 1.962 |
| 01410784 Sicklerville | 39.1 | 35.674 | 36.567 / 36.921 | 0.753 / 0.893 / 0.893 |

Caveats: the ground is the app's solver bed rebuilt by opening each project at FloodSim dd9f74d, not a grid saved with the
scored run (runs save no ground), so code changes to the grid since the scored run would show here; Red Clay's comes from the
19 Dec A4 export of its held layout. A "bank" is simply the highest 2 m cell inside the window, which may be a levee, road or
valley wall rather than a bankfull bank (Manasquan's left side reaches 12.3 m within 35 m of the low).

**DEM mean depth (A1 second correction, 408058b; run FLOOD-PHL-20261219-0021).** Mean of (lower bank − ground) over the
gauge-section faces within W_bf/2 of the channel low, in `dem_mean_depth_m` (W_bf 30 m) and `dem_mean_depth_m_by_Wbf`:

| Gauge | W_bf 20 m | 30 m | 50 m | cells at 30 m |
|---|---|---|---|---|
| 01467048 Pennypack | 2.313 | 2.222 | 1.412 | 21 |
| 01480015 Red Clay | 3.413 | 2.766 | 1.597 | 18 |
| 01408029 Manasquan | 1.330 | 1.109 | 0.356 | 21 |
| 01410784 Sicklerville | 0.558 | 0.583 | 0.394 | 19 |

Unlike the low-to-bank depth, this mean depends on W_bf: at 50 m the window takes in floodplain above the lower bank (negative
terms; `dem_mean_depth_clip0_m_by_Wbf` floors them at 0). So the width curve matters for the carve, and W_bf = 30 m is a
placeholder until one is read. Carve stays empty here.

## A1 (c): the regional curves (run FLOOD-PHL-20261219-0023, `curves146.py`)

Both reports downloaded on THE-COW after Kyle's OK (19 Dec) and read; the PDFs are not committed (links in `bankfull146.json`).

- **Piedmont** (Pennypack, Red Clay): Cinotto 2003, USGS WRIR 03-4014, figure 19: mean depth D = 0.912 DA^0.339 (ft, mi2),
  R2 0.72, 14 sites, about 2.6-102 mi2; figure 18: width W = 13.6 DA^0.469, R2 0.80. No standard error is printed; the
  figure's band is a 95-percent confidence interval of the mean (about +-10 percent at 50 mi2, read by eye), so the band used
  here is +-30 percent, read by eye from the site scatter. The coordinator's fallback (Clune et al. 2018, 0.97 / 0.99 m) is
  within 8 percent of these.
- **Coastal Plain** (Manasquan, Sicklerville): Krstolic & Chaplin 2007, USGS SIR 2007-5162, Table 6: D = 1.145 DA^0.27345,
  R2 0.871, residual SE 0.190 (ln), 20 sites, 0.28-113 mi2; W = 10.4459 DA^0.36543. Band: approximate 95-percent
  prediction interval. No New Jersey Coastal Plain curve was opened.

| Gauge | DA (mi2) | D_bf (m) [band] | W_bf (m) | DEM mean depth at W_bf (m) | Carve = max(0, D_bf - DEM) (m) [band] |
|---|---|---|---|---|---|
| 01467048 Pennypack | 49.8 | 1.046 [0.73-1.36] | 25.9 | 2.296 | 0 [0-0] |
| 01480015 Red Clay | 52.4 | 1.064 [0.75-1.38] | 26.5 | 3.127 | 0 [0-0] |
| 01408029 Manasquan | 63.3 | 1.085 [0.74-1.59] | 14.5 | 1.476 | 0 [0-0.11] |
| 01410784 Sicklerville | 15.1 | 0.733 [0.50-1.07] | 8.6 | 0.399 | 0.334 [0.10-0.68] |

All four drainage areas are inside their curve's range. On this measure the model's channel is already deeper than the
regional bankfull mean depth at three of the four gauges, so the curve route calls for no carve there. Sicklerville's DEM mean
depth rests on few cells (W_bf/2 = 4.3 m). Nothing here is compared with e.
