# EXP-2026-303: anchor the sensor surface on mapped-point lidar or on FloodNet's "height above local low"?  (short proposal, T0)

Model / component: FloodSim tidal sensor read (FASTLOOP A5)   Owner (thread): Improve tidal flooding under the new standard   Date: 12 Dec 2026 16:35Z   Status: Done (fail, 12 Dec 16:45Z)
Champion commit: main (A5 read)   Candidate: read variant "delta" (sensor surface = lidar local low within R + FloodNet lowest_point_height_delta)   Flood type: tidal

Asked by compound (EXP-507, eyuo30 6cda0b3): at 1st St/104th St the mapped cell is 1.397 m but grates 3-7 m away sit at 0.97 m; FloodNet kb2e-tjy3 `lowest_point_height_delta_inches` = 11.89 in puts the sensor surface near 1.27 m.
Disclosure: the inputs were already computed on 11 Dec in benchmarks/tidal/pathcheck/readcheck.json (fields height_above_local_low_m, point_above_low_m 5/10/20 m, onset_inwood_scale_m). Before writing this I had seen the rows for 102nd St, 161st Ave and Russell St 1.

1. **Question.** Does "lidar local low + FloodNet delta" place the monitored surface better than lidar at the mapped point? Kills the delta form if it disagrees with point lidar where the mapped position is known good, or if it moves the surface away from the observed flood-onset level.
2. **Prediction.** The delta form does NOT hold up: FloodNet's "immediate local area" is a field judgement with no stated radius, so low + delta will scatter by more than 2 in from point lidar at 2 or more of the 4 known-good sensors (102nd, 161st, Russell 1, Davenport 1), with 161st worst (delta 0.58 m vs lidar point-above-low ~0.2 m). Onset match: point form median |onset - surface| ~0.07 m stays best. The delta form helps only as a flag for a mapped point that is off (1st St/104th).
3. **Test.** T0, cloud CPU, no model run. Sensors with raw 3DEP 1 m patches (readcheck_dem.json): 102nd, 161st, Russell 1, 1st St/104th, Davenport 1, Beach 84. Local low = min raw lidar within R = 5 m and 10 m (primary 10 m), cells >= 0.5 m NAVD88 only (excludes open water). Delta from kb2e-tjy3. Onset = observed flood-onset tide on the Inwood scale (readcheck). DEV data only; no held-out tide read.
4. **Pass line.** Adopt the delta form for the A5 read only if BOTH (a) |low10 + delta - point lidar| <= 0.05 m (2 in) at all 4 known-good sensors, and (b) median |onset - surface| over the 6 sensors is no worse than the point form. Otherwise keep point lidar and use |low10 + delta - point| > 0.10 m as a written "mapped position suspect" flag, printed beside scores and never used to move a verdict post hoc.
5. **Cost.** Seconds of CPU. Cheaper test: none (it is a table). No GPU.

## Result (append only, never edit the lines above)
12 Dec 2026 ~16:45Z, proposal commit 06e3f17; benchmarks/tidal/pathcheck/anchor303.py/json/png (chart project files flood-tidal/12-exp303-sensor-surface.png).
| Sensor | point lidar | low10 + delta | diff | onset (Inwood) |
|---|---|---|---|---|
| 102nd St (good) | 1.256 | 1.373 | +4.6 in | 1.342 |
| 161st Ave (good) | 1.329 | 1.700 | +14.6 in | 1.368 |
| Russell St 1 (good) | 1.214 | 1.201 | -0.5 in | 1.286 |
| Davenport Ct 1 (good) | 0.982 | 1.073 | +3.6 in | 1.427 (bowl rim) |
| 1st St/104th | 1.397 | 1.191 (R 5 m: 1.276) | -8.1 in | 1.390 (hollow spill) |
| Beach 84 St | 1.023 | 1.089 | +2.6 in | 1.121 |
- (a) FAIL: within 2 in at 1 of 4 known-good sensors (rule: all 4). (b) FAIL: median |onset - surface| point 0.079 m vs delta 0.142 m.
- Verdict: KEEP point lidar for the A5 read. Prediction right (161st worst, +14.6 in).
- Written flag adopted for scoring printouts: |low10 + delta - point| > 0.10 m = "mapped position suspect": 102nd St, 161st Ave, 1st St/104th. Printed beside scores only; never moves a verdict post hoc. At 102nd and 161st the onset sits within 3.4 in of point lidar, so the flag there more likely reflects FloodNet's undefined "local area" than a wrong position.
- Limits: onset cannot judge closed hollows (1st St/104th, Davenport): water enters over the rim, so onset = rim, not surface. At 1st St/104th the delta form (R 5 m, 1.276 m) is consistent with compound's peak-depth reading; that sensor stays out of tidal verdicts (A6.2) and is not re-anchored post hoc. n = 6, one survey (3DEP 2013).
- Next: none for tidal (read rule unchanged). If anyone wants 1st St/104th back in scoring, a field curb survey is the test, not a model change.
- Addendum 12 Dec 17:30Z (compound ran anchor303.py unchanged; point / low10 / delta / low10+delta-point, m): Beach 59th 1.193 / 1.166 / 0.015 / -0.012; Beach 35th 1.212 / 1.134 / 0.177 / +0.099; Beach 38th 1.411 / 1.184 / 0.165 / -0.062. None flagged (35th 1 mm under). Beach 84 control reproduced +0.066.
