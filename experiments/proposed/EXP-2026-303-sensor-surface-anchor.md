# EXP-2026-303: anchor the sensor surface on mapped-point lidar or on FloodNet's "height above local low"?  (short proposal, T0)

Model / component: FloodSim tidal sensor read (FASTLOOP A5)   Owner (thread): Improve tidal flooding under the new standard   Date: 12 Dec 2026 16:35Z   Status: Proposed
Champion commit: main (A5 read)   Candidate: read variant "delta" (sensor surface = lidar local low within R + FloodNet lowest_point_height_delta)   Flood type: tidal

Asked by compound (EXP-507, eyuo30 6cda0b3): at 1st St/104th St the mapped cell is 1.397 m but grates 3-7 m away sit at 0.97 m; FloodNet kb2e-tjy3 `lowest_point_height_delta_inches` = 11.89 in puts the sensor surface near 1.27 m.
Disclosure: the inputs were already computed on 11 Dec in benchmarks/tidal/pathcheck/readcheck.json (fields height_above_local_low_m, point_above_low_m 5/10/20 m, onset_inwood_scale_m). Before writing this I had seen the rows for 102nd St, 161st Ave and Russell St 1.

1. **Question.** Does "lidar local low + FloodNet delta" place the monitored surface better than lidar at the mapped point? Kills the delta form if it disagrees with point lidar where the mapped position is known good, or if it moves the surface away from the observed flood-onset level.
2. **Prediction.** The delta form does NOT hold up: FloodNet's "immediate local area" is a field judgement with no stated radius, so low + delta will scatter by more than 2 in from point lidar at 2 or more of the 4 known-good sensors (102nd, 161st, Russell 1, Davenport 1), with 161st worst (delta 0.58 m vs lidar point-above-low ~0.2 m). Onset match: point form median |onset - surface| ~0.07 m stays best. The delta form helps only as a flag for a mapped point that is off (1st St/104th).
3. **Test.** T0, cloud CPU, no model run. Sensors with raw 3DEP 1 m patches (readcheck_dem.json): 102nd, 161st, Russell 1, 1st St/104th, Davenport 1, Beach 84. Local low = min raw lidar within R = 5 m and 10 m (primary 10 m), cells >= 0.5 m NAVD88 only (excludes open water). Delta from kb2e-tjy3. Onset = observed flood-onset tide on the Inwood scale (readcheck). DEV data only; no held-out tide read.
4. **Pass line.** Adopt the delta form for the A5 read only if BOTH (a) |low10 + delta - point lidar| <= 0.05 m (2 in) at all 4 known-good sensors, and (b) median |onset - surface| over the 6 sensors is no worse than the point form. Otherwise keep point lidar and use |low10 + delta - point| > 0.10 m as a written "mapped position suspect" flag, printed beside scores and never used to move a verdict post hoc.
5. **Cost.** Seconds of CPU. Cheaper test: none (it is a table). No GPU.

## Result (append only, never edit the lines above)
