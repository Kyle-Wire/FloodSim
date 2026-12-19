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
