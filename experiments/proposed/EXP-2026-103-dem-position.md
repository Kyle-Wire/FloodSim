# EXP-2026-103: Can the DEM's position against the flight-day water be read from the lidar itself?  (short proposal, T1, THE-COW CPU)

Model / component: FloodSim river, terrain input   Owner (thread): "Improve river flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (input diagnosis)   Flood type: River

1. **Question.** EXP-101/102: the bed deficit = flight-day depth (gauge-free predictable) + D, the DEM low minus the flight-day
   water level (−1.5 to +1.2 m, the larger part). Two readings of D compete, and one gauge-free detector is proposed:
   **R1** D's negative values come from NWM overstating the flight-day flow (post hoc ρ −0.43), so with USGS daily flow and gage
   height on the flight day D moves toward 0 at CA, SD, WI, UT; **R2** they are real (the DEM's section minimum sits below water).
   **Detector** for the positive values (NY, VA: DEM bridges the channel): the lowest ground- or water-classified lidar return within
   the bankfull width of the snapped stem, minus the DEM there. Bridged channels have returns well below the DEM.
2. **Prediction (before computing).** R1: with USGS flight-day stage, |D| falls under 0.30 m at ≥ 3 of CA, SD, WI, UT. Detector: lowest
   return minus DEM ≤ −0.30 m at NY and VA, and within ±0.15 m at ≥ 70 % of the other gauges with a point cloud.
3. **Test.** T1, CPU on THE-COW (USGS Water Data daily values and the s3 usgs-lidar-public EPT clouds are reachable there, not from
   the cloud box). DEV gauges only (the 23 RT-3 intermediate gauges); nothing in the model changes.
4. **Pass line.** R1 holds if the ≥ 3 of 4 rule holds, else R2 stands and D is treated as real terrain. The detector is a lead
   (worth a carve rule) only if it names NY and VA and stays quiet at ≥ 70 % of the rest; otherwise drop it.
5. **Cost.** ~30-60 CPU min on THE-COW, no GPU. SPARC Live log Flood--river-exp103.log.

## Result (append only, never edit the lines above)
