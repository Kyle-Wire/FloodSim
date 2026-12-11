# EXP-2026-106: Is the gauge's water above the DEM because the rating moved (C3)?  (short proposal, T1)

Model / component: FloodSim river, gauge input (scoring side)   Owner: "Improve river flooding under the new standard"   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: none   Flood type: River

1. **Question.** C3 in `benchmarks/cycles/c3/CONTROLS-RESEARCH.md`: the flight-day stage in EXP-103 comes from one ln(Q) fit over
   decades of measurements. If the rating moved, the stage on the flight day is wrong and D ≤ −0.5 at the six gauges (CA, SD,
   CO, WI, UT, RI) is partly a gauge-number fault, not terrain.
2. **Prediction (before computing).** C3 fails: refitting on measurements within ±3 years of the flight (window midpoint for
   window gauges) moves D by less than 0.30 m at ≥ 4 of the 6, because the full fits are tight (RMSE 0.01-0.13 m).
3. **Test.** T1, cloud CPU, DEV: `rt2/results/<id>.rt1.json` measurements (time, q, gh) + datum; the USGS flight-day (or window
   median) flow from `c3/dempos/dempos.json`; lidarLow from estcheck. Same fit form as EXP-103 (ln Q, within ×3 of the flow,
   ≥ 4 points; else the nearest-epoch 4 points). Also report the 13 other gauges.
4. **Pass line.** C3 is supported if D moves toward 0 by ≥ 0.30 m at ≥ 3 of the 6 and by < 0.30 m at ≥ 70 % of the other gauges.
   Otherwise C3 is dropped and C1 (controls) / C2 (datum) remain.
5. **Cost.** Seconds, no GPU, no downloads.

## Result (append only, never edit the lines above)
