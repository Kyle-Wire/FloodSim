# EXP-2026-111: Can a 1D backwater forecast reproduce the G36 carve drops? (short proposal, T2)

Model / component: river bed input (forecast tool)   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Proposed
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
