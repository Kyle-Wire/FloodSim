# EXP-2026-144 item 6(c) (A3, scored under A4): independent verification, Red Clay Creek near Stanton DE, USGS 01480015 (TEST)

Verifier: independent subagent, 19 Dec 2026. Fresh Python in `/tmp/verify144r/out/verify144r.py` (not in the repo), run
with `python3 -I`. No FloodSim code was imported or run. I re-implemented these definitions from their text:
- `src/steady.js` `stepWindows`;
- `benchmarks/rating/rt2/score.mjs` (RT-2 Rev 8): the 50 m median, the steady tests, the step flow and the falling-level rule;
- the method of the Pennypack verifier (`c8/exp144/01467048/verify/VERIFY.md`) and of `c8/exp139/score/score139.py`
  (read for method only, not run).

Band80 [-0.359, +2.134] m and band50 [+0.24, +1.22] m come from EXP-2026-124 item 4, as score139.py and the Pennypack
verifier took them. The minimum is 3 readable points (EXP-139 item 4).

Scored: run FLOOD-PHL-20261219-0007, run 2026-12-19_003752, project "RT-3 01480015 A join tide area held", commit
2db3b20ec2ec. The files are in `benchmarks/cycles/c8/exp144/01480015/scored-held/`. This is the one sanctioned read of
TEST gauge 01480015 (Kyle card 16:23:20Z, "Score it once now"), and **Red Clay's gauge is now spent.** No other TEST gauge
was opened.

**Verdict: INSIDE band80, and inside band50.** On the clean annual peaks, the median e is **+0.619 m**, with 24 of 25
readable (range +0.495 .. +0.931; the model is high at every point). The 2 direct measurements >= Q2/2 are both readable:
+0.833 and +0.669 m. All 26 points together give a median of +0.631 m. As a sensitivity, with the step flow taken as the
planned inflow instead of the gauge flow, the median is +0.632 m (n 24). That is well above the 3-point minimum.

## Method
1. **Step windows.** rt1 `steps` [[170.184, 360], [88.084, 360], [45.59, 360]] min, with a ramp of 10 min (there is no
   rt1.ramp). The holds end at t1 = 21,600, 43,200 and 64,800 s. The gauge clock (2000-01-01) starts at step 1, so the
   12 h fill is excluded.
2. **Level.** Each reading's level is the median of the non-null wse over the 45 gauge cells with distM <= 50 m. A step's
   level is the last reading in (t1 - 601, t1 + 1].
   - Steady on level: at least 5 readings, with a range of at most 1 mm.
   - Steady on flow: the gauge-section flow over the last 5 min is within 1 % of the 5 min before.
   - The level must not rise as the flow falls.
   - The step flow is the gauge-section flow over the last 10 min (the change of cumulative net volume in `lines.json`).
3. **Step rule, A4.** White Clay joins below the gauge, so gaugeShare = q gauge / Red Clay inflow, which must be within
   5 %. The outlet-section share is **not** used to drop steps: under A4 the line misses part of White Clay's inflow. That
   share is reported only.
4. **Points.**
   - The 25 clean annual peaks in rt1 `peakref.peaks`. Observed = peakref stage, which is NAVD88: for example 1990-05-29
     has gh 4.5354 m in peaks-139.json and datum -0.351, which gives 4.185.
   - The direct measurements with q >= Q2/2 (Q2 = 3,095 cfs = 87.64 m³/s): 2 points, observed = gh + datum (-0.35052 m).
   - Model level: linear in ln q between the scored steps, placed at their gauge flows. A point outside that range is not
     read (no extrapolation).
   - e = model - observed. The verdict is the median over the readable peaks, as for Pennypack.

## Steps (recomputed; equal to levels.json and p3-tools.json to the digits given)
| step | q in Red Clay | q in White Clay | q gauge | gaugeShare | z (m NAVD88) | readings / drift | 5-min flow ratio | steady | outlet / both inflows (reported only) | scored |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 170.184 | 257.999 | 170.241 | 1.0003 | 6.258 | 8 / 0 mm | 1.0000 | yes | 0.668 | **yes** |
| 2 | 88.084 | 133.535 | 88.175 | 1.0010 | 5.345 | 8 / 0 mm | 1.0000 | yes | 0.709 | **yes** |
| 3 | 45.590 | 69.114 | 45.593 | 1.0001 | 4.699 | 9 / 1 mm | 1.0000 | yes | 0.775 | **yes** |

- The level falls with the flow at every step.
- The books gap recomputed from summary.json is -711 m³ (-0.0043 % of inflow), equal to p3-tools.
- solver: sides closed, polyEdge wall (727,974 cells), heldSide east (720 cells), fixed outlet 0.97 m on 310 south cells.

## Residuals
| kind | time | q m³/s | observed | model | e |
|---|---|---|---|---|---|
| direct | 2019-06-20 | 52.386 | 4.002 | 4.835 | +0.833 |
| direct | 2024-03-23 | 64.562 | 4.371 | 5.040 | +0.669 |
| peak | 2008-02-13 | 45.590 | 3.752 | not read | - |
| peak | 1995-03-08 | 52.386 | 4.285 | 4.835 | +0.550 |
| peak | 2015-06-28 | 52.386 | 3.904 | 4.835 | +0.931 |
| peak | 2022-04-19 | 52.386 | 4.084 | 4.835 | +0.751 |
| peak | 2016-02-25 | 56.634 | 4.100 | 4.911 | +0.811 |
| peak | 1990-05-29 | 57.766 | 4.185 | 4.931 | +0.746 |
| peak | 2008-12-12 | 61.448 | 4.133 | 4.991 | +0.858 |
| peak | 2011-12-08 | 64.279 | 4.200 | 5.035 | +0.835 |
| peak | 1993-03-04 | 64.562 | 4.316 | 5.040 | +0.724 |
| peak | 2009-12-09 | 73.907 | 4.426 | 5.172 | +0.746 |
| peak | 2023-06-27 | 79.854 | 4.639 | 5.248 | +0.609 |
| peak | 1996-10-19 | 84.384 | 4.764 | 5.302 | +0.538 |
| peak | 2007-03-02 | 86.366 | 4.487 | 5.325 | +0.838 |
| peak | 2000-12-17 | 88.915 | 4.862 | 5.357 | +0.495 |
| peak | 2018-08-13 | 90.048 | 4.801 | 5.374 | +0.573 |
| peak | 2012-10-29 | 96.560 | 4.837 | 5.471 | +0.634 |
| peak | 2021-09-02 | 106.471 | 5.029 | 5.607 | +0.578 |
| peak | 2005-03-29 | 107.038 | 4.974 | 5.614 | +0.640 |
| peak | 2025-07-10 | 107.604 | 5.044 | 5.621 | +0.577 |
| peak | 2024-08-09 | 108.454 | 5.057 | 5.632 | +0.575 |
| peak | 2017-07-24 | 134.788 | 5.361 | 5.934 | +0.573 |
| peak | 2006-06-28 | 141.584 | 5.374 | 6.002 | +0.628 |
| peak | 1994-01-28 | 144.699 | 5.474 | 6.032 | +0.558 |
| peak | 1996-01-19 | 150.929 | 5.557 | 6.091 | +0.534 |
| peak | 2014-05-01 | 170.184 | 5.739 | 6.258 | +0.519 |

| reading | n | median e | band80 | band50 |
|---|---|---|---|---|
| **peaks (verdict)** | 24 / 25 | **+0.619** | inside | inside |
| peaks + direct | 26 / 27 | +0.631 | inside | inside |
| direct only | 2 / 2 | +0.751 | (n < 3) | - |
| peaks, step flow = planned inflow | 24 | +0.632 | inside | inside |

## Odd things and doubts
- **The step flows are set to peak flows.** Steps 1 and 3 equal the 2014-05-01 and 2008-02-13 peaks exactly. Each step's
  gauge flow runs a little above its inflow (+0.03 %, +0.10 %, +0.01 %). So the top peak is read (170.184 <= 170.241), but
  the lowest peak, 45.590, falls 0.007 % below step 3's 45.593 and is not read. Rev 8's strict rule applies, the same as
  Pennypack's 63.43 point.
- **Peaks repeat.** Three peaks carry the same flow, 52.386 m³/s, as do the 2019 direct point and two others at 64.56. These
  are USGS-rated values with stages 3.90-4.29 m, a 0.38 m scatter at one flow. That scatter in the reference itself is about
  the size of the spread of e.
- **Peak flows come from the rating.** e is the model against USGS's rating, except for the 2 direct points, which agree
  (+0.67, +0.83).
- **Not checked independently:** A4's (i)-(d) review, the wall-contact trigger (p3-tools: 0), the frames rule and the land-cover log.
  I recomputed only the books gap and the solver flags from summary.json.
- **The tidal outlet is held at 0.97 m about 2.6 km downstream.** The gauge levels (4.70-6.26 m) sit 3.7-5.3 m above it,
  so the held level is unlikely to control the gauge, but this was not tested.
- The table has one group (site 01480015), so no between-unit test is possible from it. physlib `check()` reports only
  that.
- No git commit or push.

Files: `residuals.csv` (27 rows), `residuals.meta.json` (physlib-residual-table/1, bucket TEST), `out.json` (full step and
point detail) and `verify144r.py`.
