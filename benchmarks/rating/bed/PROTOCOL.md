# BED-1: FloodSim's riverbed guess against USGS channel surveys (written 3 Dec 2026, before any data is read)

**Why.** Hydro-flattened 3DEP has no riverbed under the flight-day water. FloodSim's optional bathymetry
(`src/bathymetry.js`, `carveChannels`) carves a parabolic channel sized by the Bieger et al. (2015) bankfull curves
from drainage area. Sadana et al. 2026 (HESS 30, 5491) report that bathymetry estimated from the 2-year flow
systematically underestimates the channel. The edge sandbox (B5) shows a 2 m hidden channel moves the river 0.34 m.
If RT-2 (configuration A, no carve) misses, configuration B (the carve) is the next registered try. This check sizes
the curve first, on gauges that are not RT-2's.

**Data.** USGS Water Data API `channel-measurements`: the measured channel width and area at a field visit, with the
discharge. Gauges come from RT-2's screened list (`rt2/candidates.json` `screened`). Only gauges that were screened
past the peaks request and are **not** RT-2 sites or reserves (`rt2/sites.json`) are used, so nothing here touches the
sites RT-2 scores.

**Per gauge.**
- Take the channel measurements since 2010 with discharge from 0.5 × Q2 to 1.5 × Q2, where Q2 is the median annual
  peak since 1990 from at least 10 peaks. That band is near bankfull.
- From their medians, compute W_m (width), A_m (area) and D_m = A_m / W_m.
- From the drainage area, compute the Bieger nationwide curve W_b and D_b.
- The ratios are rW = W_m / W_b, rD = D_m / D_b and rA = A_m / (W_b · D_b).
- A gauge counts with at least 2 such measurements.

**Rule, fixed now.**
- If the median rA over the counted gauges is between 0.75 and 1.33, configuration B uses the curve as it is.
- Otherwise, configuration B scales the curve: W × median rW and D × median rD.
- Either way, the scale comes only from these gauges.
- At least 30 gauges must count, or the check gives no scale and B uses the curve as it is.

**Known limits, stated now.** Above bankfull the measured width and area include water over the banks, which
biases the ratios up. A measurement section is chosen for good gauging, often a narrow, regular reach. The carve's
depth is the curve's depth less the bank height above the flat water; the check sizes the curve, not that
subtraction.

**Reported:** each gauge's ratios, the spread (10th and 90th percentiles), and the ratios by state.
