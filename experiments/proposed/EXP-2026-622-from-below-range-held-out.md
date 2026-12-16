# EXP-2026-622: Does the "from below" range (rule fix A) hold on FloodNet sensors it was not built from?  (short proposal, T1)

Model / component: FloodSim tide edge on land (sea-level rise), report rule clause 1 (fix A)   Owner (thread): "Improve sea-level rise flooding, cycle 7"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9: T1, cloud CPU, < 1 h, DEV only)
Region: northeast-1, `nyc-ny`.   Champion: none (terrain screen + rule)   Flood type: sea-level rise

Background. Fix A (in force since CHI D97 A2, Kyle 16 Dec 18:37Z) shows low ground the tide cannot reach over land as a
range: it may flood from below once the tide is above its own ground; the land spill S is where over-land flooding
certainly starts. Found on 12 FloodNet sensors (EXP-616/621), where the measured onset z0 lay in [z_low, S] at 12/12.

1. **Question.** On tidally-flagged FloodNet sensors never used by EXP-616/620/621, does the tide that floods the
   street on dry days lie inside the range [z_low − 0.15, S + 0.15] (z_low = lowest 1 m cell within 10 m, S = 1 m land
   spill there)? And is the range informative, i.e. better than a range taken from a random other place? If it fails,
   it kills fix A as written (the range is wrong or empty of meaning) and the report class goes back to Kyle.
2. **Prediction.** Held-out set H1 = the 18 tidally-flagged sensors with ≥ 1 dry-weather flood that are not in
   `benchmarks/tidal/triage/onset.csv` (never fitted, never in 616-621). Per sensor h_min = the lowest gauge high water
   among its dry-weather floods (an upper estimate of its onset). Predicted: 15 of 18 inside the range; at ≥ 6 the flood
   comes below S − 0.15 (from below: the over-land answer alone misses them); shuffled ranges (each h_min against every
   range from sensors in other NTAs) contain ≤ 55 %. Unchanged: the 1 m map reproduces EXP-616's z_low and S for its 14
   primary sensors within 0.02 m (same tiles, rebuilt in a fresh container with GAUGE_BY=water).
3. **Test.** T1, cloud CPU, `benchmarks/slr/northeast/exp622_heldout.py` on a fresh `reach1m.py --box nyc` build
   (GAUGE_BY=water, as the rule now requires). Events: `benchmarks/tidal/data/floodnet-events-slim.csv`; dry = ≤ 2
   non-tidal sensors wet within ± 3 h of the event peak (the tidal triage rule); tide = NOAA CO-OPS high water (H/HH,
   NAVD88) within ± 4 h of the peak, gauge by water path (North Channel 8517201 = Sandy Hook + 0.095 m, the 619 rule).
   TEST/SEALED episode days and a day either side dropped (tidal `sites.json`). Bucket: DEV. Secondary set H2 (reported
   apart, not in the pass line): the 9 `onset.csv` rows with csi < 0.4 (in 616's table, not used to find A), scored by
   their z0. Readout only: share of dry DEV high tides with H ≥ S + 0.15 while installed that log a flood (uptime unknown).
   Planted check first: move 4 H1 sensors' h_min to S + 0.5 and to z_low − 0.5; the scorer must count all 8 as outside.
   Gate: containment by NTA (the group) with a group bootstrap 90 % interval; leave-one-NTA-out.
4. **Pass line.** PASS if ≥ 14 of 18 H1 sensors are inside AND shuffled containment is ≥ 20 points lower than the
   real one. FAIL (drop fix A as written) if ≤ 10 of 18 inside, or the shuffle is within 10 points (the range says
   nothing about the place). In between: NO VERDICT, look at which side misses. If fewer than 18 fall inside the 1 m
   domain, the line scales (≥ 78 % / ≤ 56 %).
5. **Cost.** Data rebuild ~30 min wall (3DEP 1 m tiles ~4 GB, priority flood ~4 min), scoring seconds. 0 GPU h.
   Cheaper test considered: re-using 616's z/f mosaic (gone with that container).

## Result (append only, never edit the lines above)
