# EXP-2026-110: Are the big negative D gauges a gauge-datum offset? (short proposal, T0-T2)

Model / component: river test inputs (gauge stage vs lidar)   Owner: Improve river flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: none   Flood type: river

1. **Question.** Hypothesis C2 (CONTROLS-RESEARCH.md): at the 6 gauges with D <= −0.5 m (CA, SD, CO, WI, UT, RI), the USGS
   stage-to-NAVD88 conversion is off, not the terrain or physics. Kills C2 if lidar water returns agree with the converted
   flight-day stage within 0.25 m at those gauges as well as at the others.
2. **Prediction (written first).** C2 explains at most 2 of the 6 (WI, which we already know is 0.90 m off, plus maybe one more);
   gauges whose datum was set by map or interpolation (USGS alt_meth_cd not survey/GNSS) carry larger |water-return − stage|
   than surveyed ones. Physics and model stay unchanged.
3. **Test.** T0/T2, CPU on THE-COW, DEV bucket only (23 DEV gauges; no TEST site, no model run). Per gauge: datum method and
   stated accuracy (alt_meth_cd, alt_acy_va); USGS stage on the lidar flight day converted to NAVD88; median of the lidar
   class-9 (water) or near-water ground returns within 30 m of the gauge; difference and its spread.
4. **Pass line (C2 supported).** At >= 3 of the 6 negative-D gauges, |water return − converted stage| >= 0.40 m with the
   same sign as D, and <= 1 of the 17 others shows that. Otherwise C2 is dropped (as C3 was in EXP-106).
5. **Cost.** CPU only, ~1-2 h wall on THE-COW (USGS and 3DEP are not reachable from the cloud). No GPU.

## Result (append only, never edit the lines above)
12 Dec 2026 ~18:15Z. Data: c2d4498 (benchmarks/cycles/c3/datum/, 22 of 23 DEV gauges; NE tile not read). Chart exp110-score.png.
Scored with the USGS daily stage on the flight day (the stated stage; NWM-based flightstage only where USGS has none: NY, WY).
- Pass line, as written: MET. Negative-D gauges with |water − stage| >= 0.40 m, same sign as D: CO −1.23, SD −0.61, WI −0.89,
  CA −0.46 (4 of 6; RI +2.96 opposite sign, UT −0.18). Others: 0 of 16 same sign (MO +0.74 has the opposite sign; KY +0.395).
- But the test is circular for 17 of 22 gauges: with no class-9 water returns, the "water level" is the lowest ground return,
  the same points the DEM is built from, so it repeats D. Of the 4 hits only WI has real water returns (338 points), and WI's
  0.89 m offset was already known (EXP-104). The other independent gauges (VA, KY, TN 03431060, ID) sit on the 1:1 line:
  lidar water agrees with the DEM low, and the gauge offset is what D says.
- Datum method: all 23 are NAVD88 set by levelling, GPS or GNSS; none by map or interpolation, so that part of the prediction
  cannot be tested. No conversion step exists to be wrong.
- Decision: C2 is NOT supported as a general cause. It stands at WI only. The pass line was met through a flaw in my own test
  design (the low-ground fallback), which I report rather than count. RI's +3 m is gauge position on a steep reach, not datum.
- Next most informative step (CPU): none left in C1-C5 that the data here can separate; the remaining lead is a gauge-free
  natural-control finder, which needs field station descriptions not in the USGS API.
