# EXP-2026-144 item 6(b): independent verification, Sicklerville 01410784 (DEV)

Verifier: independent subagent, 18 Dec 2026, fresh Python in `/tmp/verify144/verify144.py` (not in the repo; no FloodSim
code imported or run). Definitions read from `benchmarks/rating/rt2/score.mjs` (RT-2 Rev 8) and `src/steady.js`
(`stepWindows`); method from EXP-2026-124 items 3-4 and EXP-136's verifier (`exp136/score/score136.py`, read, not reused).
Only gauge 01410784 was opened. Run scored once.

**Verdict, item 6(b): PASS.** Scored (p3-tools `notScored: []`), median e = **+0.1672 m** (6 of 7 readable), |+0.1672 - 0.167|
= 0.0002 m <= 0.15 m. Median inside band80 [-0.359, +2.134], below band50 [+0.24, +1.22] (as EXP-136).

## Method
1. Step windows from rt1 `steps` [[3.511, 300], [14.611, 900]] min, ramp 10 min: hold ends t1 = 18,000 s and 72,000 s.
2. Gauge level per reading = median of non-null wse over gauge cells with distM <= 50 m (57 cells); a step's level = the last
   reading in (t1 - 601, t1 + 1]. Steady on level: >= 5 readings, range <= 1 mm. Steady on flow: gauge-section flow
   (change of cumulative net volume in lines.json) over the last 5 min within 1 % of the 5 min before. Step flow = gauge-
   section flow over the last 10 min. Level does not fall as flow rises. Outlet share = outlet-section flow / inflow.
3. Measurements with q >= Q2/2 (Q2 = 223 cfs = 6.3147 m3/s, half 3.1573): model level linear in ln q between the two steps,
   no extrapolation; observed = datum 34.174176 m + gh; e = model - observed; median over readable.

## Steps (recomputed; equal to levels.json in both runs)
| run | step | qIn | q gauge | z (m NAVD88) | readings / drift | gaugeShare | outletShare | steady |
|---|---|---|---|---|---|---|---|---|
| 136 | 1 | 3.511 | 3.5076 | 36.024 | 7 / 0 mm | 0.999 | 0.981 | yes |
| 136 | 2 | 14.611 | 14.5928 | 36.279 | 7 / 0 mm | 0.9988 | 0.9984 | yes |
| 144 | 1 | 3.511 | 3.5075 | 36.024 | 7 / 0 mm | 0.999 | 0.981 | yes |
| 144 | 2 | 14.611 | 14.5909 | 36.279 | 9 / 0 mm | 0.9986 | 0.9982 | yes |

Outlet within 5 % of inflow at both steps (1.9 %, 0.2 %); above item 6(b)'s 90 % trigger. p3-tools: `notScored: []`,
`exp144.polyEdge: wall`, `wallContactNearGauge: 0`, frames ok, books gap 4.7e-6 of inflow.

## Residuals (EXP-144) and change from EXP-136
| time | q m3/s | observed | model 144 | e 144 | model 136 | Δ 144-136 |
|---|---|---|---|---|---|---|
| 2015-06-29 | 3.5113 | 35.8110 | 36.0242 | +0.2132 | 36.0242 | +0.00001 |
| 2011-04-18 | 4.2758 | 35.7927 | 36.0594 | +0.2668 | 36.0594 | +0.00001 |
| 2011-08-16 | 5.2953 | 35.8719 | 36.0977 | +0.2258 | 36.0977 | +0.00001 |
| 2017-07-25 | 5.8333 | 35.9938 | 36.1150 | +0.1212 | 36.1150 | +0.00001 |
| 2011-08-15 17:04 | 9.9675 | 36.1097 | 36.2108 | +0.1012 | 36.2108 | +0.00002 |
| 2011-08-15 14:11 | 10.2224 | 36.1523 | 36.2154 | +0.0630 | 36.2153 | +0.00002 |
| 2011-08-28 | 14.6115 | 36.4480 | not read | - | not read | - |

The top measurement (14.6115) is above the top step's gauge flow (14.5909) and is not read (no extrapolation; rt2
score.mjs would read it on its `extrapolatedTop` line). Same code on EXP-136's files gives +0.16719 m, reproducing the filed
+0.167 m (6 of 7 readable).

## Notes and what was not done
- The two runs' gauge levels agree within 1 mm at every compared reading (cell positions, lidar and bed identical; grid
  indices, reading count 978 vs 765 and commits differ, so these are two runs, not a copy). The walls change nothing at the
  gauge, as item 8 predicted (< 0.10 m); the test therefore checks that walls do no harm here, not that they help.
- Not checked independently: the wall-contact trigger and the edge/rim counts (no depth grid in the files; taken from
  p3-tools.json), the books, the frames rule, and the build (area, ringLow). No TEST gauge (Red Clay) opened. No git commit.
