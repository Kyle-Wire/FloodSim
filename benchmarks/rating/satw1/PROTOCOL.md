# SAT-W1: river width from satellite water masks at the DEV gauges (CPU only)

Written 8 Dec 2026, ~18:50 UTC, before any satellite image was read or any width scored. Fast-loop test (rule 10a).

**Question.** Can open satellite water masks give a river's wetted width at a gauge better than BED-3 (the ungauged model in
`src/bed3-model.js`), so that a river's own imagery could size its channel where it has no survey?

**Sites.** The 23 DEV gauges in `../bed3/dev.json`. Nothing outside DEV is read. Measurements: the HYDRoSWOT rows at those
gauges (`.cache/bed3/dev-hydroswot.csv`, 328 rows at 18 gauges; the other 5 have none and are reported as not scored).

**Data (free, open, commercial use allowed).**
- JRC Global Surface Water v1.4 occurrence, 30 m (Pekel et al. 2016; Microsoft Planetary Computer `jrc-gsw`).
- Sentinel-2 L2A, 10/20 m (Copernicus, free and open; Planetary Computer `sentinel-2-l2a`), 2017-2025.
- USGS daily mean discharge (Water Data OGC API `daily`, parameter 00060, statistic 00003).
- The river's direction at the gauge: the NHDPlus flowline through it (NLDI).

**Method.**
1. Per site, up to 20 Sentinel-2 dates with scene cloud < 20 % and, inside 300 m of the gauge, no cloud, shadow, snow or
   no-data in the scene classification (SCL), spread across the flow range (dates sorted by that day's flow, taken evenly).
2. Water fraction per 10 m pixel from NDWI (green, NIR) by linear unmixing between the window's land and water end members
   (5th and 95th percentile NDWI, water end member only if the window has open water); MNDWI (green, SWIR 20 m) as a check.
3. Wetted width = sum of water fraction × step along 5 transects across the flowline, at −100, −50, 0, +50, +100 m from the
   gauge, keeping only the run of water connected to the flowline; the median of the 5.
4. Per site, fit ln W = a + b ln Q over the dates with width > 0 (at least 5 dates, b clipped to 0-1); predict W at each
   HYDRoSWOT measurement's Q. JRC: the occurrence-weighted width on the same transects (one width per site, no flow term).
5. BED-3: `bed3Predict` at each measurement's Q, with the gauge's area, Q2, place and altitude (the L variant's inputs).

**Pass rule (one line, fixed now):** Sentinel-2 median |ln(W_pred / W_measured)| over the scored measurements is lower than
BED-3's on the same measurements. Reported apart for measured width < 40 m and ≥ 40 m, and per site; JRC is reported beside
them but is not part of the rule.

Outputs: `results/<time>/` (per-date widths, per-site fits, per-measurement errors, chart of satellite vs BED-3 vs measured).
Log: SPARC Live `Flood--satw1.log`.
