# P10 step 0: inputs for a no-survey bed-depth proxy at the 23 DEV gauges (11 Dec 2026)

CPU only, open public data. One row per gauge in `rows.csv` (all `bucket = DEV`); coverage chart `rows.png`, counts
`coverage.json`. Gauges = the 23 of the RT-3 intermediate look (`rating/bed3/dev.json`, from rt3/intermediate.json). No
TEST site, RT-3 batch 4, undried P1 passer or rt4 site was read. Nothing here is fitted or compared to errors yet.

Order: `geo.py` -> `nwm.py mean` -> `nwm.py day` -> `rows.py`. Downloads are cached in `.cache/` (not committed).

## Coverage (gauges with a value, of 23)

| column | n | how |
|---|---|---|
| surveyed_deficit_m, n_survey, survey_how | 23 | as ../bedsurvey: lidar low in the RT-3 gauge section - surveyed bed. 15 from HYDRoSWOT max depth, 8 estimated (stage - 1.45 x mean depth: RI, AL, TN 03431060, SD, NE, OK, WY, CA). Reproduces bedsurvey.json at the 10 shared gauges within 0.01 m |
| lidar_flat_width_m, flat_reach_len_m | 23 | 0 at 19 gauges: no hydro-flattened surface there (see 2) |
| lidar_ws_slope | 23 | lowest lidar within 3 m of the snapped stem, straight-line fit over -500..+500 m |
| lidar_date | 23 | **14 exact flight days** from the GPS times of the lidar points at the gauge; 9 collection windows only |
| q_flight_nwm and both ratios | 17 | 14 flight days + 3 window medians (SD, NE, OK); **6 blank: flown after the NWM v3.0 retrospective ends (1 Feb 2023)**: PA, AL, KY, MN, ND, CO |
| drainage_km2, reach_slope | 23 | RT-3 project (rt1.areaKm2, rt1.slope) |
| bank_landcover | 23 | NLCD 2021, dominant class within 30 m of the snapped stem, +-500 m, open water left out |
| bridge_within_200m | 23 | 17 yes |
| lidar_year | 23 | flight year where the day is known, else the window's end year |
| lidar_pts_per_m2 | 14 | only where the flight day was read (same points) |

## How each column was made, and why cells are blank

1. **Stem.** USGS NLDI main-stem flowlines 2 km up and down from rt1.comid, snapped to the lidar channel by the cheapest
   path within 80 m (as ../stemsnap). The gauge sits 1-50 m from the snapped stem (NH 50 m, the rest <= 31 m).
2. **Flat water (hydro-flattening).** A cell counts as flattened if its 5 x 5 neighbourhood fits a plane within 3 mm RMS.
   flat_reach_len_m is the run of snapped-stem metres on such cells through the gauge (gaps <= 5 m bridged, gauge found
   within 10 m); lidar_flat_width_m is the run of such cells across the stem there. Only KY (22.5 m wide, 38 m long), TN 03431060
   (18.5 / 263), WI (13.5 / 43) and MO (16.5 / 16) have any. The other 19 read 0, which is a real value (the 3DEP spec
   flattens only streams about 30 m wide or more), but at VA half the stem within 100 m is flattened (planar share 0.51)
   and the gauge point itself is not. The 3 mm threshold is my choice; I did not tune it.
3. **Lidar date.** The DEM actually served at the gauge was found by matching the 3DEP ImageServer's value at the gauge
   and 4 points 40 m away against each candidate source alone (5 of 5 match at 21 gauges, 4 of 5 at KY; OK is served
   from a 2009 1/9 arc-second DEM, not 1 m). Its WESM work unit gives the window. Where the same flight is published as
   an EPT point cloud (USGS, s3://usgs-lidar-public), the points within 25 m of the gauge give the day (GPS time); a cloud
   published under another name was accepted only if >= 80 % of those points fall inside the WESM window. **No day at 9:**
   MN, PA, AL, KY, ND, CO (flown 2022-2025, not yet published as EPT), SD and NE (no EPT for that flight), OK (the 2009 cloud's times did not fall inside
   the window).
4. **q_flight_nwm.** NWM v3.0 retrospective, CHRTOUT streamflow at rt1.comid (all 23 COMIDs are NWM reaches), UTC
   daily mean on the flight day; median of daily means over the window where only a window is known (SD 783 days, NE 24,
   OK 109: not a flight-day flow). NWM mean = mean of every 6th 28-day block of the 1979-2023 record (96 blocks, 64,512 h
   per reach); an estimate, not the full mean. Q2 = rt1.q2Cfs, as build.mjs uses it.
   **Blank at 6:** flown after the retrospective ends. A gauge-free fill would be the operational NWM analysis without
   data assimilation (public on Google Cloud); not done here. NE's NWM flow is 0 (an ephemeral creek in NWM:
   mean 0.004 m3/s against Q2 3.2 m3/s), so both NE ratios are 0.
5. **lidar_pts_per_m2.** Points of every class within 25 m of the gauge / area, from the same EPT points: a local
   density, not the work unit's nominal one. Blank wherever no point cloud was read (the 9 above). lidar_ql in the
   extra columns gives the nominal quality level for all but OK.
6. **bridge_within_200m.** 1 if an FHWA NBI waterway bridge (item 42B 5-9) is within 200 m of the gauge in a straight
   line, or a road or rail bridge in the OSM screen (rating/nbi/dev-sites.json) is within 200 m along the stem.
   Footbridges, cycleways and tracks are left out of the OSM side. bridge_how lists what was found.
7. **survey_how "est"** rows rest on mean depth x 1.45 (national HYDRoSWOT median max/mean), not a measured thalweg.
   WV, PA, CO and TN 03565500 have one max-depth measurement; KY and ND two.

Extra columns after `bucket`: lidar_date_how, q_flight_how, nwm_mean_m3s, q2_m3s, lidar_ql, lidar_source, flat_at_gauge,
bank_landcover_share, bridge_how, comid, error_rt3a_m (RT-3 configuration A error, DEV).

Licences: USGS 3DEP, NLDI, HYDRoSWOT and Water Data (US public domain / CC0), NOAA NWM retrospective (open, NOAA Open
Data Dissemination), MRLC NLCD (public domain), FHWA NBI (public), OSM via the earlier screen (ODbL, attribution).
