# FloodSim/EXP-2026-150: model creek shape and speed vs USGS field measurements at the four DEV gauges (T0/T1, CPU)
Proposed 19 Dec 2026 after EXP-2026-146..149 found no lead for the high bias (model reads high at all four DEV gauges:
Pennypack 01467048 +1.43 m, Red Clay 01480015 +0.62, Manasquan 01408029 +0.20, Sicklerville 01410784 +0.17).
Kyle typed 19:25:00Z (cmsg_013HE6sc1CeGVyUp17zsv9UmSZ2raRjRe3tWTek1G6sT8c): "yes, pull the USGS field measurements".
Standing approval: CPU, < 1 h, DEV only. Data: USGS NWIS field measurements (public domain): discharge, width, area,
mean velocity, gauge height, date.
1. **Question.** At measured flows, is the model's gauge section too small (width x depth = area) or is its water too slow
   (velocity) for the same discharge? Which term carries the high bias?
2. **Prediction (written before the pull).** For the higher field measurements (top quarter of Q at each gauge):
   model section area at the measured gauge height is >= 30 % smaller than USGS's measured area at Pennypack, and the
   model's mean velocity at the measured Q (read from the steady steps, ln q interpolation, no extrapolation) is
   <= 0.8 x USGS's. Red Clay shows the same sign, smaller. Width matches within 20 % everywhere (lidar sees banks).
   So the bias sits in the hidden bed below the lidar water surface or in roughness, not in width.
3. **Test.** Per gauge, per measurement in the model's step range:
   - USGS width, area, velocity, gauge height (converted to NAVD88 with the gauge datum, stated);
   - model at the gauge cells: wet width, area below that water level on the run's own 2 m ground, and the model's own
     velocity at the matching step flow;
   - ratios model/USGS for width, area, velocity, and the depth-area implied gap (m of missing bed);
   - one chart per gauge: USGS points vs model curves over Q, labelled observed vs model.
4. **Pass line (lead).** Area ratio <= 0.7 OR velocity ratio <= 0.8 at >= 3 of 4 gauges with the same sign as e, and the
   ratio ranks with e (Spearman >= 0.8). A lead then goes through residuals.gate and a forecast of the level change before
   any build or GPU card. No lead = the bias is not at the gauge section; next look is the reach below.
5. **Cost.** CPU < 1 h, one small public download per gauge. Measurement levels are DEV for these gauges (no TEST look).
