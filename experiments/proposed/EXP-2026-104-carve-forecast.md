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
