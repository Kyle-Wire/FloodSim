# EXP-2026-144 item 6(b): independent verification, Pennypack Creek 01467048 (DEV)

Verifier: independent subagent, 19 Dec 2026. Fresh Python in `/tmp/verify144p/verify144p.py` (not in the repo). No FloodSim
code was imported or run. I read the definitions in `benchmarks/rating/rt2/score.mjs` (RT-2 Rev 8) and `src/steady.js`
(`stepWindows`). The scoring set and method follow EXP-2026-120's own verifier (`c5/exp120/01467048/verify/VERIFY.md`) and
the Sicklerville check (`c8/exp144/01410784/verify/VERIFY.md`). I opened only gauge 01467048 and no TEST gauge. The run was
scored once.

Scored: run FLOOD-PHL-20261218-0027, run 2026-12-18_201504, project "RT-3 01467048 A area g100", commit 25b97a7c148a,
files in `../scored-g100/` (outputs 0e54523).

**Verdict, item 6(b) Pennypack: PASS.** The run is scored (p3-tools `notScored: []`, `wallContactNearGauge: 0`). On the 27
clean annual peaks, the median e is **+1.483 m** with 26 of 27 readable. |+1.483 - 1.43| = 0.053 m, inside the 0.15 m line. The
median is inside band80 [-0.359, +2.134] and above band50 [+0.24, +1.22]; EXP-120 had the same placement. Read the same way as
EXP-120 (steps 3-2 only), the median is +1.428 m with 14 readable (|Δ| 0.002 m), which also passes. The same code on
EXP-120's filed files gives **+1.4326 m**, which reproduces the filed +1.43 m.

## Method
1. **Step windows.** rt1 `steps` [[227.384, 350], [120.095, 350], [63.43, 350]] min, with a 10 min ramp and no `rt1.ramp`.
   The holds end at t1 = 21,000, 42,000 and 63,000 s. The gauge-cell clock starts at the first step, so the 11.67 h fill is
   excluded.
2. **Gauge level per reading.** The median of the non-null wse over the gauge cells with distM <= 50 m (45 cells). A step's
   level is the last reading in (t1 - 601, t1 + 1].
   - Steady on level: at least 5 readings, with a range of at most 1 mm.
   - Steady on flow: the gauge-section flow (change of cumulative net volume in `lines.json`) over the last 5 min is within
     1 % of the 5 min before.
   - The step flow is the gauge-section flow over the last 10 min. The level must not rise as the flow falls.
   - outletShare = outlet-section flow / inflow.
   - A step is scored only if it is steady and its outlet is within 5 % of the inflow. This is EXP-120's rule: it dropped
     EXP-120's step 1, at 0.920.
3. **Points, the set EXP-120 scored.**
   - Direct measurements with q >= Q2/2 (Q2 = 4275 cfs = 121.05 m³/s): 1 point.
   - The 27 clean annual peaks in rt1 `peakref.peaks`. This list is identical in this run's rt1 and EXP-120's rt1; I did not
     open `screen/peakref.json`. Observed = peak stage (NAVD88 = gh + 6.46176 m).
   - Direct: observed = gh + datum 6.46176 m.
   - Model level: linear in ln q between scored steps placed at their gauge-section flows. A point outside that range is not
     read (no extrapolation). e = model - observed. The verdict is the median over the readable peaks; EXP-120 reported the
     direct point separately.

**One difference from EXP-120 comes from the run, not the method.** In this run step 1's outlet carries 100.0 % of the inflow,
so the 5 % rule now scores it, and the readable range grows from [63.5, 118.4] to [63.55, 227.42] m³/s. That adds the 12 high
peaks (122.6-227.4 m³/s) and 1991-08-09. Those 13 peaks have a median e of +1.50 m, so the all-steps median rises 0.05 m above
the 13-peak one. As a like-for-like check I also report steps 3-2 only. Both readings pass.

## Steps (recomputed; equal to levels.json / p3-tools.json in all runs to the digits given)
| run | step | qIn | q gauge | z (m NAVD88) | readings / drift | gaugeShare | outletShare | steady | scored |
|---|---|---|---|---|---|---|---|---|---|
| 120 | 1 | 227.384 | 212.177 | 11.517 | 8 / 0 mm | 0.9331 | 0.9198 | yes | **no** (outlet off by 8 %) |
| 120 | 2 | 120.095 | 118.415 | 10.634 | 8 / 0 mm | 0.9860 | 0.9860 | yes | yes |
| 120 | 3 | 63.430 | 63.541 | 9.927 | 10 / 0 mm | 1.0017 | 1.0022 | yes | yes |
| 144 g100 | 1 | 227.384 | 227.417 | 11.633 | 8 / 0 mm | 1.0001 | 1.0001 | yes | yes |
| 144 g100 | 2 | 120.095 | 120.168 | 10.646 | 8 / 0 mm | 1.0006 | 1.0006 | yes | yes |
| 144 g100 | 3 | 63.430 | 63.550 | 9.921 | 8 / 0 mm | 1.0019 | 1.0024 | yes | yes |
| 144 -0021 (NOT SCORED, levels only) | 1 | 227.384 | 227.422 | 11.635 | 8 / 0 mm | 1.0002 | 1.0002 | yes | not a score |
| 144 -0021 (NOT SCORED, levels only) | 2 | 120.095 | 120.165 | 10.648 | 8 / 0 mm | 1.0006 | 1.0006 | yes | not a score |
| 144 -0021 (NOT SCORED, levels only) | 3 | 63.430 | 63.547 | 9.924 | 8 / 0 mm | 1.0019 | 1.0023 | yes | not a score |

- **Change from EXP-120.** The walls closed the side loss. Step 1's gauge flow went from 93 % to 100 % of the inflow, and its
  level rose 0.116 m (11.517 to 11.633 m), as it should with 15 m³/s more through the gauge. Steps 2 and 3 moved +0.012 m and
  -0.006 m.
- **g100 against the earlier -0021 build** (grown 30 m, NOT SCORED for wall contact). The levels agree within 3 mm at every step.
- **Run checks.** No step's outlet is near item 6(b)'s 90 % trigger. p3-tools also reports: books gap 1.2e-6 of inflow, frames
  ok, 790 readings, polyEdge wall with 1,195,458 wall cells, sides closedOut. logcheck: landCoverUnavailable 0, http429 0, and
  NLCD 2021 loaded.

## Residuals (EXP-144 g100), with EXP-120 at the same q
| kind | time | q m³/s | observed | model 144 | e 144 | e 144 steps 3-2 | e 120 |
|---|---|---|---|---|---|---|---|
| direct | 2018-12-21 | 63.430 | 8.641 | not read | - | - | - |
| peak | 2002-06-07 | 63.430 | 8.577 | not read | - | - | - |
| peak | 2022-04-08 | 71.925 | 8.687 | 10.062 | +1.375 | +1.375 | +1.381 |
| peak | 1989-10-20 | 73.624 | 8.443 | 10.088 | +1.645 | +1.645 | +1.651 |
| peak | 2016-02-25 | 77.305 | 8.751 | 10.144 | +1.393 | +1.393 | +1.399 |
| peak | 2015-01-18 | 82.402 | 8.812 | 10.217 | +1.405 | +1.405 | +1.410 |
| peak | 1992-06-05 | 86.650 | 8.605 | 10.274 | +1.669 | +1.669 | +1.674 |
| peak | 2003-02-22 | 87.499 | 8.873 | 10.285 | +1.412 | +1.412 | +1.417 |
| peak | 2017-06-24 | 88.915 | 8.888 | 10.303 | +1.415 | +1.415 | +1.421 |
| peak | 2011-12-08 | 107.604 | 9.092 | 10.520 | +1.428 | +1.428 | +1.433 |
| peak | 2000-09-19 | 109.869 | 9.114 | 10.544 | +1.430 | +1.430 | +1.435 |
| peak | 1994-03-10 | 110.436 | 9.004 | 10.550 | +1.546 | +1.546 | +1.551 |
| peak | 2013-08-13 | 114.683 | 9.165 | 10.593 | +1.428 | +1.428 | +1.433 |
| peak | 2018-04-16 | 116.665 | 9.184 | 10.612 | +1.428 | +1.428 | +1.433 |
| peak | 2008-03-08 | 118.364 | 9.202 | 10.629 | +1.427 | +1.427 | +1.432 |
| peak | 1991-08-09 | 119.497 | 8.992 | 10.640 | +1.648 | +1.648 | not read |
| peak | 2010-07-13 | 122.612 | 9.242 | 10.677 | +1.435 | - | - |
| peak | 2023-06-25 | 139.885 | 9.406 | 10.881 | +1.475 | - | - |
| peak | 1993-08-17 | 141.867 | 9.235 | 10.903 | +1.668 | - | - |
| peak | 2005-04-03 | 142.434 | 9.431 | 10.909 | +1.478 | - | - |
| peak | 1996-09-09 | 147.248 | 9.473 | 10.960 | +1.487 | - | - |
| peak | 2018-11-25 | 150.362 | 9.501 | 10.993 | +1.492 | - | - |
| peak | 1996-10-19 | 154.610 | 9.540 | 11.036 | +1.496 | - | - |
| peak | 2007-04-15 | 163.105 | 9.613 | 11.119 | +1.506 | - | - |
| peak | 2020-07-06 | 167.069 | 9.647 | 11.156 | +1.509 | - | - |
| peak | 2006-06-28 | 183.776 | 9.787 | 11.303 | +1.516 | - | - |
| peak | 2009-08-02 | 188.024 | 9.821 | 11.339 | +1.518 | - | - |
| peak | 2014-05-01 | 227.384 | 10.122 | 11.633 | +1.511 | - | - |

| reading | readable peaks | median e | range | \|Δ\| from +1.43 | band80 | band50 |
|---|---|---|---|---|---|---|
| **all scored steps (verdict)** | 26 / 27 | **+1.483** | +1.375 .. +1.669 | 0.053 | inside | above |
| steps 3-2 only (EXP-120's window) | 14 / 27 | +1.428 | +1.375 .. +1.669 | 0.002 | inside | above |
| the 13 peaks EXP-120 read | 13 | +1.428 | | 0.002 | inside | above |

- The direct point and the 2002 peak (both 63.4297 m³/s) lie 0.19 % below step 3's gauge flow, as in EXP-120, so they are not
  read.
- The top peak (2014-05-01, 227.384) lies just inside step 1's gauge flow (227.417).
- On the 13 peaks both runs read, this run is 4.7-5.9 mm lower at every point.

## Reproduction (same code, EXP-120's filed files `c5/exp120/01467048/`)
- Steps 1-3 reproduce EXP-120's VERIFY table to the last digit: step 1 is not scored at outletShare 0.9198.
- 13 of 27 peaks are readable, with a median e of **+1.4326 m**. The filed value is +1.433 (VERIFY), rounded to +1.43 in the
  EXP-120 result.
- Every one of the 28 rows matches the filed `residuals.csv` within 0.0005 m (readable/unreadable identical).

## Doubts and what was not checked
- **Which steps count.** Item 6(b) says "scored with the same verifier", and EXP-120's rule (drop a step whose outlet is
  more than 5 % off) now keeps step 1, which changes the point set from 13 to 26 peaks. I took the rule as written for the
  verdict and give steps 3-2 as a sensitivity. The verdict is PASS either way, with margins of 0.097 m and 0.148 m.
- **The 12 high peaks.** These are newly read. They sit on a line between steps 2 and 1, with only two steps across
  120-227 m³/s, so no curvature in the model rating can be seen there. Their median (+1.50 m) is 0.07 m above the low-flow
  peaks.
- **Peak flows are rating-based.** USGS converted them from stage, so e here is the model against USGS's rating, not against
  independent flow measurements. This is unchanged from EXP-120. The only direct point >= Q2/2 is again not readable.
- **Not checked independently** (taken from p3-tools.json and logcheck.json; there is no depth grid in the files):
  - the wall-contact trigger;
  - the edge and rim counts;
  - the books;
  - the frames rule;
  - the land-cover log check;
  - the build (area, ringLow, ringFreeboard).

  I did not open `screen/peakref.json`. The peak list is identical across both rt1 files, and the datum (stage = gh +
  6.46176 m) was checked by EXP-120's verifier.
- **Not a score.** The -0021 run (`../scored/`) was used only to compare step levels; it stays NOT SCORED. No TEST gauge
  (Red Clay 01480015) was opened. No git commit.

Files: `residuals.csv` (28 rows), `residuals.meta.json` (physlib-residual-table/1; one group, site 01467048, so no
between-unit test is possible from it).
