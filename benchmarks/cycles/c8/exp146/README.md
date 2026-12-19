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
- **Not in this file: USGS IV stage and flow on the flight days, and the channel survey.** They are left empty for all four
  (`held` in each row). Pulling them waits on Kyle's own OK on this machine. HYDRoSWOT bulk rows are not on THE-COW
  (`hydroswot_bulk` in `sources`); the script reads the USGS channel-measurements API instead when levels are released.
- Only two gauges have a flight day (Red Clay, Sicklerville), so a flight-day depth can be had at two of the four at most.
