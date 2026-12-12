# EXP-2026-111: Can a 1D backwater forecast reproduce the G36 carve drops? (short proposal, T2)

Model / component: river bed input (forecast tool)   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Done (FAIL)
Champion commit: main ea6fae7   Candidate: none (tool only)   Flood type: river

1. **Question.** Before any GPU run of a gauge-free carve (H1, c4/STAGES-1-4.md), is there a CPU tool that forecasts how much a
   bed carve lowers the gauge level? Kills the tool (and sends H1 straight to a small GPU probe or drops it) if it cannot
   reproduce the four drops the GPU already measured for G36 (±200 m surveyed-bed carve, taper to 400 m).
2. **Prediction (written first).** GPU drops (G3 → G36 K1, gauge level): MN 0.16 (X 1.18), NH 0.18 (X 1.09), NY 1.63 (X 2.66),
   PA 0.12 (X 0.20). (a) Linear theory with the bankfull slope over-forecasts MN and NH (≥ 0.6 per m of carve). (b) A
   standard-step 1D model on the G3 run's own lowest-ground profile (c2/gauge-reach/profile.json, 10 m stations, −400..+400 m),
   rectangular bankfull width, n fitted so the G3 water level at the gauge is reproduced, downstream level held at +400 m,
   gets NH and PA within the line, NY within it or near, and over-forecasts MN (the GPU carve followed an NHD stem that missed
   the +40 m sill, which this profile carves).
3. **Test.** T2, cloud CPU, DEV only (the 4 G36 sites, already read). Script `benchmarks/cycles/c4/fwd1d/fwd1d.py`; top step
   flow from rt3 rt1.json; carve δ(d) = X for |d| ≤ 200 m, linear to 0 at 400 m. Caveat fixed now: GPU drops are median
   errors over all scored measurements, the forecast is at the top step.
4. **Pass line.** Forecast within max(0.10 m, 30 % of the GPU drop) at ≥ 3 of the 4 sites. Fail → no 1D forecasts used for H1.
5. **Cost.** Minutes of cloud CPU. No GPU. Cheaper test considered: linear theory alone (part a, reported, not the pass line).

## Result (append only, never edit the lines above)
12 Dec 2026 ~19:40Z, cloud CPU, script `benchmarks/cycles/c4/fwd1d/fwd1d.py` -> `fwd1d.json` (proposal committed first, 492fad9).

| Site | X (m) | GPU drop | 1D drop | linear theory | n fitted | fit at gauge | within |
|---|---|---|---|---|---|---|---|
| MN 05063398 | 1.18 | 0.16 | 1.18 | 1.06 | 0.005 (bound) | +0.72 m off | no |
| NH 010965852 | 1.09 | 0.18 | 0.19 | 1.21 | 0.028 | exact | yes |
| NY 04276842 | 2.66 | 1.63 | 2.65 | 4.31 | 0.089 | exact | no |
| PA 01452000 | 0.20 | 0.12 | 0.19 | 0.21 | 0.022 | exact (profile rms 1.06 m) | yes |

**FAIL: 2 of 4 within the line (needed 3).** As predicted, MN misses (the 1D cannot even reproduce the G3 level: n runs to
its bound) and linear theory over-forecasts MN and NH. Not predicted: NY misses by 1 m (the 1D drops the full carve; the GPU
dropped 61 %, NY's gauge sits off the carved stem, gauge-reach finding 4). NH's hit is real (the high lidar bed below the gauge
holds the level, as on the GPU). PA's hit rests on a profile the 1D fits badly (rms 1.06 m), so it is weak.
Learned: a 1D on the lowest-ground profile can tell "held by the reach below" (NH) but not stem-loop or off-stem gauges, which
are common (MN, NY). Linear theory with bankfull depth is useless at these flows (F near 1). Per line 4: no 1D forecasts are
used for H1. Next most informative step: H3 data count (USGS observed peak stages at the 23 DEV gauges, CPU on THE-COW) and
the H1 question goes to a small GPU probe only if no lighter test remains.
