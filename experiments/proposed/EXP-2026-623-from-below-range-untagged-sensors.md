# EXP-2026-623: Fix A's range on FloodNet sensors not flagged as tidal, with the tide flood defined first  (short proposal, T1)

Model / component: FloodSim tide edge on land (sea-level rise), report rule clause 1 (fix A)   Owner (thread): "Improve sea-level rise flooding, cycle 7"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9: T1, cloud CPU, < 1 h, DEV only)
Region: northeast-1, `nyc-ny`.   Champion: none   Flood type: sea-level rise

Background. EXP-622 FAILED as written (5 of 17): its held-out "tidal" sensors' dry floods were mostly shallow events at
ordinary tides, which no tide rule can explain, so the test could not see fix A. Its post-hoc 20 of 23 at top-decile tides
cannot be re-scored on those sensors. This test uses sensors no tide experiment has read (FloodNet "Tidally Influenced"
= No) and fixes the tide-flood definition before reading them.

1. **Question.** On untagged FloodNet sensors whose street ground lies within reach of a big tide, do floods that come
   with a big dry-weather high tide fall in fix A's range [z_low − 0.15, S + 0.15]? Kills fix A as a general rule if
   the range is no better than a random place's, or holds at ≤ 56 %.
2. **Prediction.** Candidates: untagged sensors in the 1 m domain with z_low ≤ 2.0 m NAVD88. A *tide flood* = a FloodNet
   event on a DEV day, dry (≤ 2 OTHER untagged sensors wet within ± 3 h of its peak), whose peak is within 3 h of a high
   water in the top 10 % of DEV high waters at the sensor's water-path gauge (North Channel = Sandy Hook + 0.095 m).
   Sensors with ≥ 1 tide flood form set U; h_min = lowest such high water. Predicted: 4-12 sensors in U (most untagged
   low sensors are inland of a rim); ≥ 80 % inside; shuffled ranges (other NTAs) ≥ 20 points lower; ≥ half of U below
   S − 0.15 (from below). Readout: candidates with z_low below the top-decile tide that never log a tide flood (fix A's
   "may flood" cost), and the same for the land spill (the over-land rule's misses).
3. **Test.** T1, cloud CPU, `benchmarks/slr/northeast/exp623_untagged.py` on EXP-622's build (same tiles, GAUGE_BY=water).
   TEST/SEALED episode days and a day either side dropped. Bucket: DEV. Group: NTA (bootstrap 90 %, leave-one-out).
   Planted check: as 622 (moved h_min counted outside).
4. **Pass line.** If U has < 6 sensors: NO VERDICT (too few), report the rows. Else PASS if ≥ 80 % inside AND shuffle
   ≥ 20 points lower; FAIL if ≤ 56 % inside or shuffle within 10 points; between: NO VERDICT.
5. **Cost.** Seconds on the saved mosaic. 0 GPU h.

## Result (append only, never edit the lines above)
