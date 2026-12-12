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
