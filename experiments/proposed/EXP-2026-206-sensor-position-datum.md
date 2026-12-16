# EXP-2026-206: can sensor position or datum explain the too-dry Bell and Wallabout readings? (H7)  (short proposal, T0-T3)

Model / component: FloodSim scoring at the sensor (benchmarks/pluvial/score.mjs) and the 1 m ground   Owner (thread): Improve street ponding, cycle 2   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7 (saved runs only)   Candidate: none   Flood type: Street ponding

1. **Question.** Bell (Oct 11.1 in, Aug 4.1) and Wallabout/Throop (Oct 18.1, Aug 9.6) stay near-dry at the listed point in every
   arm so far (EXP-201 to 204). FloodNet publishes H = height of the surface under the sensor above the lowest point nearby
   (9.13 in at both). If the listed point or our datum is off, the model may already hold the right water a few metres away.
   Kills H7 at a site if the model, read with FloodNet's own datum, still falls short by more than 6 in and the reading is
   corroborated (so the shortfall is water volume, not where or how we read it).
2. **Prediction (written before looking).**
   (a) Datum gap (listed cell's height above the 15 m low on our 1 m ground, minus H): Bell about +6 in, Wallabout about +8 in
       (restated from EXP-203's 14.9 and 17.4 in, already seen; not a test).
   (b) The nearest 1 m cell whose height above the low equals H (+/- 1 in) lies 2-6 m from the listed point at both.
   (c) Datum-implied model reading r_H = max(0, model max depth at the 15 m low - H): <= 3 in at both sites, Oct storm, in every
       saved run (assumed inlets and real basins). So H7 does not rescue either site.
   (d) Corroboration (FloodNet events, DEV storm days only): Wallabout/Harrison (190 m away, H 11.54) is also wet on
       2025-10-30 with a peak >= 6 in; the Throop and Bell traces are flood hydrographs (rise >= 10 min, fall >= 20 min), not
       one-sample spikes. No other FloodNet sensor lies within 1.5 km of Bell.
   Other 8 sensors: (a)-(c) reported as controls; no prediction.
3. **Test.** T1, CPU static, DEV storms only (2025-10-30, 2026-08-20). (a)-(c): `python benchmarks/pluvial/diag/exp206/exp206.py
   <stem>` on THE-COW (EXP-203's cached 1 m ground; every saved run's grids/max_depth.f32). (d): from the cloud, NYC Open Data
   kb2e-tjy3 (metadata) and aq7i-eu5q (events), filtered to the two DEV dates before any row is read.
4. **Pass line (fixed now).** H7 EXPLAINS a site if, in at least one saved assumed-inlet run, r_H or the max depth on the
   H-matching cells within 5 m is within max(3 in, 30 %) of the Oct sensor peak, AND d_H <= 5 m. H7 is DROPPED at a site if r_H
   and the H-cell depth are short by > 6 in in every run AND (d) corroborates the reading. If (d) does not corroborate (spike, or
   neighbour dry while the sensor reads > 6 in), the site's reading is marked suspect for the QC list and not used to steer the model.
5. **Cost.** Minutes of CPU, 0 GPU. Standing approval (rule 12). Cheaper test: (d) alone from the cloud, done in the same step.

## Result (append only, never edit the lines above)
