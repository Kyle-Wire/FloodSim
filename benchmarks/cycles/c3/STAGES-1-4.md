# River cycle 3: Stages 1-4 under the Model Development Standard (11 Dec 2026)

Owner: thread "Improve river flooding under the new standard". Follows cycle 2 (`../c2/FASTLOOP.md`, P1-P10). DEV data only.

## Stage 1: the problem
River level at USGS gauges, steady flow steps on 1 m 3DEP terrain. Champion (main, switches off) median |error| 0.58 m on the
10 fast-loop DEV gauges; candidate G3 (bankfull channel n 0.035) 0.47 m; bar 0.30 m. RT-3 intermediate look (23 gauges) 0.54 m,
model high. Chart: project files `flood-river/river-status-2026-12-11.png`.
Classification: mainly **input/data error** (channel bed and terrain in the channel), with **boundary-condition** (missing weir
and flume controls at CO, SD, CA; WV downstream hold-up), **measurement/validation** (CA read 38-60 m downstream of a flume,
AL step bound, NY gauge position) and possibly **numerical** (excess head over abrupt bed steps, F32) parts.

## Stage 2: what is observed (facts)
- 96 % of the river error is a per-gauge offset (Protocol 37); at 4 of 10 the rating slope is right and the error is flat.
- Error tracks the surveyed bed deficit (lidar low − surveyed bed), ρ 0.84 (0.72 with corrected estimates). Carving the
  surveyed bed along a lidar-snapped stem (G36S, 600 m) cut the 3-site median 0.32 → 0.20 m. Diagnosis only.
- No gauge-free proxy predicted the deficit (P7, P10). Datum right at all 10. Bridges, downstream sills, inflow ruled out.
- **New (EXP-2026-101):** the deficit = flight-day water depth (0.2-1.8 m, positive everywhere) + D, the DEM low minus the
  flight-day water level (−1.5 to +1.2 m). D carries more of the spread (SD 0.72 vs 0.48 m). At NY and VA the DEM sits
  0.8-1.2 m *above* the water (bridged channel); at 10 sites the DEM low sits below the fitted flight-day water level.
- **New (EXP-2026-102):** on the clean target, gauge-free depth has skill: Manning depth at the NWM flight-day flow ρ 0.70,
  LOO −32 %; 1.45 × BED-3 depth ρ 0.61, LOO −23 %, bias ~0. P7/P10 failed because their target was mostly D.

## Stage 3: research (sources opened 11 Dec)
- Zarrabi, McDermott, Erfani, Cohen (2025), *Bankfull and Mean-Flow Channel Geometry Estimation Through Machine Learning
  Algorithms Across CONUS*, Water Resources Research 61(2), doi:10.1029/2024wr037997 (https://repository.library.noaa.gov/view/noaa/72812):
  XGBoost on HYDRoSWOT + NHDPlusV2.1, depth R² 0.69, width 0.85, 2.7 M reaches. Data CC BY 4.0 (Zenodo 10.5281/zenodo.13883263,
  https://zenodo.org/records/13883263). Our own BED-3 (state-held-out depth R² 0.72) is of the same kind and stays ours.
- Same group's BARC-SS (CIROH, https://ciroh.ua.edu/?p=5271): feeds that geometry into NOAA OWP HAND-FIM synthetic rating curves
  and moves the stage reference from the water surface down to the bed; flood-extent CSI up by as much as 113 % where FIM
  under-flooded. Same fault as ours (terrain sees water, not bed), fixed at reach scale.
- Chang et al. (2023), *The geometry of flow* (arXiv 2312.11476, https://web3.arxiv.org/pdf/2312.11476): multi-model ML on
  HYDRoSWOT, depth R² 0.67 vs 0.18 for power laws. Explains why our P10 hydraulic-geometry power law had no skill.
- Jiang, Christensen, Bauer-Gottwein (2021), HESS 25:6359 (https://hess.copernicus.org/articles/25/6359/2021/): calibrating
  river models without cross-sections from water level plus width; both together work best (RMSE ~0.5 m). Supports using
  more than one observable to pin an unknown bed.
- Agreement: all of them treat in-channel depth as a statistical prior at reach scale, not a local truth. None addresses where
  a 1 m DEM sits against the water on its flight day, which is our D. That is the gap.

## Stage 4: competing hypotheses for the remaining high bias
| # | Hypothesis | For | Against | Test that could kill it |
|---|---|---|---|---|
| H1 | Hidden flight-day depth (DEM = water surface; channel below missing) | depth positive everywhere; gauge-free depth has skill (EXP-102) | alone over-digs where DEM already low (G13 at AL/PA/CA) | carve only flight-day depth where D ≈ 0 (needs a D read) |
| H2 | DEM bridges narrow channels above the water (canopy, TIN) | NY +1.23, VA +0.80 (EXP-101) | only 2 sites scorable | EXP-103 point-cloud lowest return vs DEM |
| H3 | NWM overstates the flight-day flow, so negative D is partly fake | post hoc ρ −0.43; CA at 1.22 × Q2 on a flight day | untested; RI is a structure | EXP-103 with USGS flight-day flow |
| H4 | Missing raised controls (weirs, flumes) | CO, SD, CA read low with negative deficit; CA is a flume | the high readers have no control | structure map at CO/SD/CA, cheap CPU look |
| H5 | Excess head over abrupt bed steps (F32) | WV held by a 1.5 m drop 200 m below | one site | sill sandbox 1/2/4 m cells (CPU) |
| H6 | Channel and floodplain roughness | G3 helped 0.10 m | rating slope right at 4 of 10, error flat there | BO on n in the CPU rating sandbox (paused P10 step 5) |
| H7 | Scorer read point | CA −0.58 → −0.24 at the station | small elsewhere (≤ 0.06 m) | done: `SCORE_READ=station` diagnostic (c2/scoreread) |

Ranking by information per cost: EXP-103 (H2 + H3, CPU on THE-COW) first. It decides whether a gauge-free carve
(flight-day depth where the DEM shows water, plus bridged-channel correction) is buildable. Only if it passes: a T2 sandbox
of the carve rule, then a 2-3 site GPU probe (MN/NH/PA, where G36S gives the target to beat) under a full proposal.
