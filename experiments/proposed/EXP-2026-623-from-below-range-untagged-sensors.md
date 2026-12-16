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
16 Dec 2026 ~19:55Z, cloud CPU, `benchmarks/slr/northeast/exp623_untagged.py` on EXP-622's build -> `results/exp623-result.json`,
`exp623-candidates.csv`, `exp623-events.csv`, residual table `exp623-residuals.csv` + `.meta.json`. Planted check PASS.
65 untagged candidates (z_low ≤ 2.0 m); **U = 7 sensors with a dry top-decile tide flood: 3 inside → FAIL by the line**
(≤ 56 %); shuffle 50 % vs real 43 % (no better than a random place's range); 6 of 7 below S − 0.15. Prediction (4-12 in
U, ≥ 80 % inside, shuffle 20 points lower) wrong on the last two. What the 7 are: 160th Ave / 101st St (Hamilton Beach)
floods at 4 big tides but its 10 m radius picks a lidar water void (z_low = S = −1.62 m), so it scores "above"; three
"below" rows are single storm events the rain proxy let through (9th St / Smith St 22 in on 22 Aug 2021 = Henri;
155th Ave and Neptune Ave both on 19 Dec 2025). Readout: bathtub says 37 candidates saw a tide above their ground;
32 of them never logged a dry tide flood. The over-land screen says 8; 7 never did.
Learned: with FloodNet's events as they are (no rain gauge, storms at the biggest tides), neither this set nor 622's can
carry a clean held-out test of fix A. Fix A stays unconfirmed; the only clean FloodNet evidence remains the 12 sensors it
was built on. The readout matters on its own: a bathtub "may flood" is wrong at most low untagged sensors. Next: 624.
