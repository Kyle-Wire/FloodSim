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
12 Dec 2026 ~00:00Z. Data: THE-COW commit 2b0e5ab (`benchmarks/cycles/c3/dempos/`, 94 s CPU, SPARC Live Flood--river-exp103.log
rc=0, only the 23 DEV rt1 files opened). Scoring: `dempos/score_post.py` → `dempos/score.json` (river thread).
- **R1:** with USGS flight-day flow and stage, |D| under 0.30 m at 0 of CA (−0.56), SD (−1.43, window), WI (−0.97), UT (−0.77).
  Needed ≥ 3 of 4 → **R1 FAILS; R2 stands**: the negative D are not NWM flow error. Treated as real terrain (cause still open).
- **Detector:** NY −0.02 (min −0.17), VA +0.13 (bank-corrected; EPT heights are ellipsoidal there) → it does **not** name NY or VA.
  Quiet (|median| ≤ 0.15) at 10 of 12 others. **Detector dropped.** The DEM matches the lowest lidar returns everywhere checked:
  no bridged-channel artefact.
- Surprise: VA's +0.80 in EXP-101 came from the NWM flow (8.98 m³/s vs USGS 41.6 on the flight day). With USGS flow VA reads
  −0.33 and its flight-day water was 2.4 m deep. NY cannot be scored (USGS has no daily values for its flight day).
- Diagnostic (gauge data, so not product): with USGS flow the flight-day depth is 0.16-2.41 m at 21 gauges and the Manning depth
  tracks it at ρ 0.79 (NWM flow: 0.68). Flow error is the main noise in the depth part.
**Learned.** H2 (DEM bridging) is dead, and H3 (NWM flow) explains VA only. The hidden part of the bed is the flight-day water
depth, which is predictable, and better flow helps. The negative D at 10 gauges is real and still unexplained; it is where a
carve would over-dig (AL/PA/CA in G13). Next: EXP-2026-104, score a gauge-free carve on the bed itself before any solver run.
