# River, standard cycle 2 (folder c4): Stages 1-4 (12 Dec 2026)

Owner: thread "Improve river flooding, cycle 2". Starts from STATUS.md river section (cycle 3 closed, main ea6fae7).
DEV bucket only: the 23 RT-3 intermediate gauges and the 10 cycle-2 fast-loop sites, all already read. Nothing here opens a
TEST or SEALED value (the 13 unread TEST gauges stay closed).

## Stage 1-2: understand and diagnose (new readings of saved DEV results, cloud CPU, post hoc)
**D1. The "low readers" are gauge sections, not river physics.** At the three steepest scored gauges the model reads low
(CO 09143000 −0.29, SD 06402430 −0.39, CA 10265150 −0.32 m, RT-3 config A). From the saved run files:
- CO and SD: the measured level lies *inside* the model's own level spread over the ±50 m it is read along the channel
  (CO −0.93..+1.74 m, SD −0.59..+0.46 m), because at slopes of 0.066 and 0.018 a 30 m gauge-position uncertainty alone is
  2.0 and 0.5 m of level. The test cannot resolve a 0.3 m error there. CA's spread is ±0.06 m, so CA's −0.32 m is real.
- CO and SD measure in a section 12-25 times smaller in area than the model's channel at the gauge, with velocities 9-14 times
  the model's (c2/gauge-reach/README.md). That is a constructed or rock control section at the gauge, the kind of site USGS
  picks or builds (artificial controls "where natural controls do not exist", USGS OFR 84-600, p. 6). CA is a flume
  (EXP-105), RI a structure.
- Reading: no scored gauge shows an unmapped *natural* control that a report's river would also have. The open lead
  "find natural controls without a gauge" is mostly a property of gauge sites. It stays open, demoted.

**D2. The stated range was measured near bankfull.** Scored measurements span 0.5-2 × Q2 at 20 of 23 gauges (only ND, NE, WY,
SD reach ≥ 4 × Q2). Within-site trend of error with ln(Q/Q2) (15 gauges with spread): median ≈ 0, mixed sign (VA −0.92,
TN −1.08 per unit ln Q; MO +0.88, MN +0.43). Reports apply the range at flood flows (Q100 is typically 3-6 × Q2). The range is
untested there; no evidence yet that it shrinks or grows.

**D3. A short carve moves the gauge level little.** The surveyed-bed carve G36 (±200 m) lowered the level per metre of carve by
0.13 (MN), 0.16 (NH), 0.61 (NY), 0.61 (PA). Linear backwater theory says the level at a gauge is the bed change downstream,
weighted over a length L ≈ 0.3 h (1 − F²) / S (derived in fwd1d/README.md), which for MN and NH (L ~ 100-170 m) predicts
0.7-0.85, not 0.13-0.16. The gap is local hold-ups in the lidar bed below the gauge (MN's uncarved sill at +40 m, NH's high
lidar bed to +420 m; c2 FASTLOOP P8-P9). So a gauge-free carve can only act if it runs the whole reach, and its effect is set by
the reach below the gauge, not the gauge section.

## Stage 3: research (opened 12 Dec)
- Neal et al. 2021, WRR, "Estimating river channel bathymetry in large scale flood inundation models"
  (https://essopenarchive.org/doi/full/10.1002/essoar.10504180.1): global models size channels by uniform flow or hydraulic
  geometry; solving gradually varied flow instead cut water-surface-profile error 66 % and removed backwater bias. Our
  EXP-104 carve is a uniform-flow (Manning) depth at one section: same family as the method they replaced.
- Jiang, Westphal Christensen, Bauer-Gottwein, HESS preprint hess-2021-210 (https://hess.copernicus.org/preprints/hess-2021-210/hess-2021-210-manuscript-version3.pdf):
  calibrating 1D cross-sections from water level plus width beats either alone (RMSE 0.44-0.50 m); errors are largest above
  bankfull. Supports D2: bankfull skill does not carry to floods by itself.
- Ferguson 2007, WRR 43 W05427 (https://durham-repository.worktribe.com/OutputFile/1572350): of resistance laws needing no grain
  size, Jarrett (V = 3.10 R^0.83 S^0.12) does about as well as the variable-power equation in V but over-predicts slow flows.
  FloodSim has Jarrett behind channelN 'jarrett' (c1 F2), tested only on a 1-2 cell mask. At CO and SD the land-cover n on the
  channel (0.117, 0.070) is already at Jarrett's value, so roughness does not explain their low reading (consistent with D1).
- USGS OFR 84-600 (Turk, Parker, Williams 1986, https://pubs.usgs.gov/of/1984/0600/report.pdf): section controls at gauges
  can be natural or constructed; artificial controls where natural ones are missing. Gauged small streams over-sample controls.
- Earlier (cycle 3, CONTROLS-RESEARCH.md): pool-riffle spacing 1.7-9.3 widths; SWOT useless under 100 m; 3DHP Z from the same DEM.

## Stage 4: competing hypotheses, with the cheapest test of each
| # | Hypothesis | Predicts | Cheapest test |
|---|---|---|---|
| H1 | Reach-long gauge-free carve (Manning depth at NWM flight-day flow along the whole stem, mapped-structure guard) lowers the high readers by ≥ half its depth | gauge level drop ≥ 0.5 × carve at NH, MN; little change at CA (guarded) | T2: a 1D backwater forecast, first validated on the 4 G36 GPU drops (EXP-2026-111) |
| H2 | Level error is the downstream hold-up, not the gauge section | 1D with the run's own lidar bed reproduces G36's small drops at MN/NH | same EXP-111 (bed from the G3 run vs bankfull slope) |
| H3 | The range does not carry to flood flows | error at ≥ 3 × Q2 differs from error near Q2 by > 0.3 m at ≥ 1/3 of gauges | T1 on THE-COW: USGS annual peaks (observed peak stage) at the 23 DEV gauges, count usable; GPU steps only after |
| H4 | Low readers are gauge control sections | CO/SD stay inside position spread; area ratio > 5 marks them | scorer flag (no model change), proposed to Kyle with the range |
| H5 | Steep channel n too low (Jarrett) | low readers move up with Jarrett on the bankfull footprint | dropped on paper: land-cover n there is already ≈ Jarrett (CO 0.117 vs 0.12, SD 0.070 vs 0.072) |

Order: EXP-111 (cloud CPU, minutes) decides whether a 1D tool can forecast carve effects before any GPU; then H3 data count on
THE-COW (CPU); a GPU probe of H1 only if EXP-111 passes and its forecast clears the H1 line.

## Results log
- EXP-2026-111 (T2, cloud CPU): 1D backwater forecast of the G36 drops FAILS, 2 of 4 within (NH, PA hit; MN, NY miss).
  No 1D forecasts for H1. `fwd1d/fwd1d.json`.
- D1 chart: `lowreaders/lowreaders.png` (error vs the model's ±50 m level spread, steepest left; 3 of 23 inside: CO, SD, IA).
- EXP-2026-112 (H3 data count): proposed, runs on THE-COW.
