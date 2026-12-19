# FloodSim/EXP-2026-151: what holds Pennypack's water up below the gauge (T0, CPU, saved results)
Proposed 19 Dec 2026 after EXP-2026-150 (Pennypack 01467048 section about right, model water ~4x too slow, surface too flat).
Standing approval: CPU, < 1 h, DEV only, saved run grids only (no new data, no GPU).
1. **Question.** Along Pennypack Creek from the gauge to the model's outlet, where does the model's water surface stop
   following the bed (flat pool, then a drop), and what in the model's ground or setup makes it?
2. **Prediction.** A single model control within 2.5 km below the gauge, most likely at the ~0.5 m drop above Welsh Rd,
   made by raised model ground across the channel (fill, road or a lidar artifact over water) or by a channel cut by the
   model edge; removing its head would lower the gauge by >= 0.7 m (half of e) by a 1D backwater estimate.
3. **Test.** Top-step and lowest-step profiles along the mapped creek: model bed (lowest cell), water level, width, speed,
   Froude; flag reaches where water slope < 25 % of bed slope over >= 200 m and every drop >= 0.2 m within 50 m; at each
   flagged spot, the cross-section ground, land cover n, OSM features and the build's edge/outlet; 1D standard-step estimate
   of the gauge level with each flagged spot's head removed (stated n and section). One chart labelled model.
4. **Pass line (lead).** One identified spot whose removal estimate lowers the gauge >= 0.7 m at the top step AND >= 0.5 m at
   the lowest step, with a physical cause named in the model input. Then residuals.gate is not needed for a single-site
   input fault, but a written fix + forecast, then a DEV GPU card to Kyle. Otherwise no lead.
5. **Cost.** CPU < 1 h.

### Result (19 Dec 2026, run FLOOD-PHL-20261219-0043, 4c6ef4fa, benchmarks/cycles/c8/exp151/): FAIL, no lead
Removal estimates at the gauge (top / lowest step): narrow stretch above Welsh Rd 0.08 / 0.01 m (all head removed 0.13 /
0.03), bed step ~1.9 km 0.00 / 0.00, steep last stretch 0.01 / 0.00; all three 0.09 / 0.01 m vs 0.7 / 0.5 needed. The
single-control prediction was wrong. Post hoc (1D scaled to the 2D profile, not a lead): ~80 % of the creek cells below the
gauge carry forest/woody-wetland n ~0.10 vs 0.045 at the gauge; capping channel cells at 0.045 forecasts -0.60 / -0.55 m vs
e 1.52 / 1.35 (about 40 %). EXP-148's gate ruling on reach n stands (wrong sign across sites; Manasquan has the same n and
reads +0.20, so the same change could push it below -0.3 m).
