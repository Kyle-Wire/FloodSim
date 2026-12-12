# EXP-2026-104: Would a gauge-free flight-day-depth carve put the bed closer to the surveyed bed?  (short proposal, T1)

Model / component: FloodSim river, channel bed input   Owner (thread): "Improve river flooding under the new standard"   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: carve rule only, not built   Flood type: River

1. **Question.** Before building a carve switch: if the model carved the Manning depth at the NWM flight-day flow (×1.45, the
   gauge-free depth that passed EXP-102) below the DEM's channel low, would the bed at the gauge land closer to the surveyed bed
   than with no carve, a constant 0.9 m carve (P10's forecast) or a BED-3 carve? Bed error = deficit − carve depth.
2. **Prediction (before computing).** Median |bed error| falls ≥ 30 % vs no carve, but the worst-site clause fails: at the gauges
   where the DEM already sits below the water (CO, SD, CA, WI, UT, RI) the carve over-digs by > 0.5 m. If so, the carve needs a
   do-not-carve guard that no gauge-free input gives yet, and a GPU probe is not worth it.
3. **Test.** T1, CPU, DEV, the 16 gauges with an NWM flight-day flow (`c3/flightdepth/flightdepth.json`, deficits from c2).
   Arithmetic only; no solver. The same four rules on the 15 measured-max gauges as a check.
4. **Pass line.** The Manning carve passes if median |bed error| ≤ 0.7 × no-carve AND no gauge's |bed error| grows by > 0.30 m
   vs no carve AND it beats the constant 0.9 m carve on the median. Pass → T2 sandbox and a 2-3 site GPU probe proposal
   (MN/NH/PA, full template). Fail on the worst-site clause → no GPU; next look is what makes the DEM sit below the water.
5. **Cost.** Seconds of CPU in the cloud.

## Result (append only, never edit the lines above)
12 Dec 2026 ~00:15Z, `benchmarks/cycles/c3/carve/` (carve.py, carve.json). 16 gauges with an NWM flight-day flow.
| rule | median abs(bed error) | worst growth vs no carve | gauges worse by > 0.30 m |
|---|---|---|---|
| no carve | 0.600 | 0 | 0 |
| constant 0.9 m | 0.575 | +0.90 (RI) | 6 |
| 1.45 × BED-3 at Q_F | 0.516 | +0.98 (CA) | 5 |
| Manning at Q_F | **0.424** | **+0.89 (CA)** | 2 (CA, WI) |
Manning: −29 % (line −30 %, missed by 0.004 m), worst-site clause fails (CA +0.89, WI +0.73), beats the constant → **FAIL**, as
predicted. On the 10 measured-max gauges: 0.83 → 0.42, worst WI +0.73, also fail. No GPU.
Post hoc looks (not tests): (1) Where the lidar classed water returns in the channel (VA, TN 1060, MO, ID, WI), their height sits
within 0.22 m of the USGS flight-day stage at 4 of 5, so the stage fit and the DEM agree there; WI is 0.90 m off (a gauge-specific
offset: datum or rating). (2) The large negative D sit at the gauges with a raised control: CA is a flume, CO and SD were already
flagged for weir/flume controls (cycle 2), RI is a structure. A control holds the gauge's water above the natural channel the DEM
shows, so carving there over-digs. That ties H4 (missing controls) to the over-dig.
**Learned.** The depth part is predictable, but a carve fails wherever a control sets the gauge level. Next: EXP-2026-105, can
controls be found without the gauge's own stage (station descriptions, gauge names, OSM weirs/dams), as a do-not-carve guard.
