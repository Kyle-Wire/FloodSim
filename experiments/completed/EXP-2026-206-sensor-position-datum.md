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
### Result (16 Dec 2026, ~01:35Z; (a)-(c) THE-COW commit 6b5a539 diag/exp206/exp206.json|csv; (d) cloud, NYC Open Data read 01:10Z)
Chart `benchmarks/pluvial/figures/13-exp205-206.png` (left), neighbours `figures/14-exp206-neighbours.png`. One device fix:
the .hdr reader choked on "byteorder LSBFIRST" (text kept as text). All 1 m grids read.

| | Bell (H 9.13) | Wallabout/Throop (H 9.13) |
|---|---|---|
| (a) datum gap | +5.75 in | +8.26 in |
| (b) d_H / low distance | 3.3 m / 3.9 m | 2.9 m / 6.7 m |
| (c) Oct sensor; model at listed / at low / r_H | 11.06; base 180829: 6.94 / 21.82 / **12.69** (other Oct runs r_H 14.1, 14.2, 24.5) | 18.11; 111430: 0.0 / 15.78 / **6.65** (H-cells 7.2) |
| (c) Aug sensor; r_H | 4.06; 9.29 | 9.61; 1.31 |
| (d) neighbours, 30 Oct 2025 | 56th Ave/Springfield 1.2 km: 21.9 in | Walton/Marcy 12.6, Lee/Middleton 16.8, Marcy/Hopkins 7.2, Wythe 6.3, Kent 8.2; Harrison (187 m) dry |
| trace (events table) | onset 19 min, drain 38 min | onset 25 min, drain 64 min |

**Pass line. Bell: H7 EXPLAINS** (base assumed-inlet run r_H 12.69 vs 11.06, within max(3 in, 30 %); d_H 3.3 m <= 5).
**Wallabout: H7 DROPPED** (short 11.5 in in the only Oct run, > 6; reading corroborated: area-wide flooding that evening, a
real hydrograph. Harrison staying dry is the one dissent).
**Forecast:** (a) restated, held. (b) held (2.9, 3.3 m). (c) MISSED at Bell (said <= 3 in; it is 12.7), held at Wallabout.
(d) Harrison wet MISSED (dry); "no neighbour within 1.5 km of Bell" MISSED (one, 21.9 in); hydrograph shapes held.
**What was learned.** Bell was never too dry in the assumed-inlet model: our listed cell sits 5.75 in above the surface
FloodNet measures, and read on FloodNet's own datum the model holds 12.7 in against 11.1 measured (Aug 9.3 vs 4.1: too deep).
Caveat that matters: the real-basin replays (EXP-201/202/204 C) left the 15 m low at about 2.7 in (EXP-204 M15), so with real
basins Bell is still too dry even on this datum. Datum gaps across the 10 sensors run from -13 in (Gun Hill) to +35 in (133rd)
with d_H 0.9-9 m: the listed-point read is not one bias but a site-by-site one, so the official score should read the model
the way FloodNet defines its reading. That is a scoring change: it waits for its own proposal and is never chosen by which
read scores better. Wallabout is a genuine water shortfall shared by its neighbourhood; the 600 m box contains only one other
sensor (Harrison), so the box edge (catchment cut) is the next suspect.
**Next most informative step:** EXP-2026-208, T0: share of Wallabout's surface catchment that the 600 m box cuts off (Bell,
Linden as controls), from the 3DEP 1/3 arc-second DEM in the cloud.
