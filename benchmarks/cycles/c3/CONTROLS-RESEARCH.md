# Finding the gauge's hydraulic control without the gauge: research and competing hypotheses (12 Dec 2026)

Why: EXP-104 showed a gauge-free carve (flight-day water depth) would cut the median bed miss 0.60 → 0.42 m but over-digs
where the gauge's water sits above the DEM's channel (D ≤ −0.5 m: CA, SD, CO, WI, UT, RI). EXP-105: mapped structures flag
only CA. Asked by the coordinator: research how others find controls without gauges, then hypotheses before any test.

## What the sources say (opened 11-12 Dec)
- **3DEP hydro-flattening** (Lidar Base Specification, Appendix 2, https://www.usgs.gov/core-science-systems/ngp/ss/lidar-base-specification-appendix-2-hydro-flattening-reference):
  water bodies are made flat from breaklines; no absolute accuracy is required for water-surface elevations. So a flattened
  DEM's water level is not a measurement of the flight-day water, which bears on WI (flattened, 0.9 m below the gauge).
- **Elevation-Derived Hydrography / 3DHP** (https://www.usgs.gov/ngp-standards-and-specifications/elevation-derived-hydrography-data-acquisition-specifications-19):
  lidar-derived flowlines carry Z values that must match the DEM and must not rise downstream; culverts and terrain breaches
  are separate connector features. Useful as a cleaner stem than NHD where 3DHP is published, but its Z comes from the same DEM,
  so it cannot see a control the DEM does not show.
- **Pool-riffle sequences** (Mahdade, Le Moine, Moussa, HESS discussions 2018, https://hess.copernicus.org/preprints/hess-2018-381/hess-2018-381.pdf;
  Mahdade et al., HESS 24:3513, 2020, https://hess.copernicus.org/articles/24/3513/2020/hess-24-3513-2020.html): pools and riffles
  repeat at 1.7 to 9.3 bankfull widths; wavelet ridge methods find their spacing and amplitude from bed profiles (surveyed,
  not lidar). A riffle crest is the usual low-flow control, so the control is likely within ~2-9 widths below a gauge.
- **SWOT** (NASA ARSET Q&A, https://earthdata.nasa.gov/s3fs-public/2025-06/arset-swot-part1-qa.pdf): slope accuracy is specified
  for rivers wider than 100 m over 10 km reaches; only SWORD rivers are processed. Our gauges are 13-59 m wide: SWOT cannot
  help here (same verdict as the 7 Dec riverbed brief).
- Gap: none of these finds a gauge's control from public data on small rivers. USGS station manuscripts describe controls
  ("control is a gravel riffle 100 ft below the gage") but the Water Data API does not serve them (EXP-105).

## Competing hypotheses for D ≤ −0.5 m (the gauge's water above the DEM's channel)
| # | Hypothesis | For | Against | Cheapest test |
|---|---|---|---|---|
| C1 | **Riffle or structure control just below the gauge**, not mapped: the gauge pool is held up; the DEM's section minimum lies below the drop | CA flume; CO/SD weir-like controls (cycle 2); pool-riffle spacing puts a control within 2-9 widths | cycle 2 found no bed rise > 0.12 m below any gauge | water-surface slope break in the DEM profile 0 to +9 widths below the gauge vs above (data already in `dempos.json` stations ±100 m) |
| C2 | **Gauge datum or stage offset vs NAVD88 lidar** (the gauge number is wrong in elevation, not the terrain) | WI: lidar water returns 0.90 m below the USGS stage; datum accuracy is self-reported | at 4 of 5 water-return gauges they agree within 0.22 m | water returns vs stage at every gauge with class-9 or near-water returns; datum method field (alt_meth_cd) per gauge |
| C3 | **Rating has shifted**: decades of measurements fitted as one line give the wrong flight-day stage | fits pool 15-132 measurements over many years; AL rating moved between visits | fit RMSE small (0.01-0.13 m) | refit on measurements within ±3 years of the flight; does D move toward 0 at the six? |
| C4 | **Hydro-flattened water set low** (breakline at or below bank, no accuracy rule) | WI flattened; spec sets no accuracy | only 4 of 23 gauges flattened | D at flattened vs not flattened gauges (n small) |
| C5 | **The DEM is right and the scorer reads the wrong place** (section minimum downstream on a slope) | CA scored 38-60 m downstream | slope does not explain D (EXP-102 side check ρ −0.05) | already tested: weak |

Ranking by information per cost: C3 and C2 are the cheapest (cloud, committed data, minutes) and decide whether the six are
input faults at the gauge rather than physics. C1 is the one that could become a gauge-free guard; it uses the EXP-103
station profiles (±100 m only, which reaches 2-9 widths at 13-50 m wide rivers). Proposed next: EXP-2026-106 testing C3 and
C2 together (the gauge's own numbers), then EXP-2026-107 for C1, each with its prediction written first.
