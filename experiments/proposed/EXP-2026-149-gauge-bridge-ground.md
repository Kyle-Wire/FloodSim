# FloodSim/EXP-2026-149: does the lidar ground keep a bridge deck or fill at the gauge sections? (T0-T1, CPU, DEV)

Proposed 19 Dec 2026 after EXP-2026-148 found no lead (Kyle card pending, recommended option). Standing approval: CPU, < 1 h,
DEV only (Pennypack 01467048, Red Clay 01480015, Manasquan 01408029, Sicklerville 01410784).
1. **Question.** At each gauge's road bridge (OSM bridge ways within 150 m of the gauge), does the model's 2 m ground under the
   deck footprint sit above the ground 30-60 m up- and downstream on the same channel line, i.e. a deck or approach fill left
   in the bare-earth lidar? How much flow area does it take away at the step flows?
2. **Prediction.** Pennypack (gauge "at Lower Rhawn St Bdg") shows a hump >= 1 m under the deck and loses >= 40 % of its section
   area at the top step. Red Clay and Sicklerville show smaller humps (0.3-1 m). Manasquan's gauge is not at the bridge, so no
   hump. The hump sizes rank with e (Spearman >= 0.8).
3. **Test.** For each site:
   - the channel-line profile of the run's own 2 m ground through each OSM bridge within 2 km below the gauge and 150 m above
     it (the gauge bridge first);
   - hump = median ground under the deck footprint minus the median of the 30-60 m reaches on both sides;
   - section-area loss at each step's model level, plus the 1D afflux estimate from the area loss (Yarnell/energy, stated);
   - whether the build's crossing list or the app's deck-removal path (app/map.js ~4087, needs channelN 'bankfull') touched
     the bridge;
   - one picture per site: ground profile, deck span, step levels, labelled model.
4. **Pass line.** Lead if the gauge-bridge hump is >= 0.5 m at >= 2 sites AND the hump (or afflux) ranks with e (Spearman >=
   0.8 over 4) AND the afflux forecast is >= 50 % of e at Pennypack. A lead goes through residuals.gate, then a DEV GPU card to
   Kyle (deck-removal switch on, no new code if it covers it). No lead = park; the stated range stays.
5. **Cost.** CPU < 1 h; no gauge read.

### Kyle's site look (19 Dec 2026 19:10Z, Google Earth, recorded before any EXP-149 number is computed)
Observed by Kyle (14 screenshots, Google Earth imagery and its elevation profiles; those profiles come from Google's own
terrain, not our lidar, so they show shape, not levels to compare):
- Pennypack 1, Rhawn St (gauge bridge): one open concrete arch, ~38 m measured across; creek fully open under it; banks ~8-8.7 m,
  channel ~7.2-7.4 m on Google's profile. Real deck does not squeeze the channel.
- Pennypack 2, trail footbridge beside the gauge: open creek ~29 m across, no obstruction.
- Pennypack 3, creek toward Welsh Rd: a road crossing (box/culvert look) near 40.0494 N 75.0267 W; deep channel on the profile.
- Red Clay 1, West Newport Pike: two road bridges side by side, ~21 m across.
- Red Clay 2, flat reach: wide marsh/meadow bend.
- Red Clay 3, ~1.8 km below: a visible low weir/riffle line across the creek by the Hale Byrnes House (39.7019 N 75.6500 W),
  creek ~40-60 m wide, concrete structure on the bank.
- Manasquan: bendy natural channel; a small bridge near spot 1.
- Sicklerville 1, Williamstown Rd: short span or culvert, ~13 m across.
Effect on the test (no rule change): the question stays "does the model's 2 m ground keep a deck or fill that the real arch
does not have". Added reading only: the model ground step across the Red Clay 3 weir line (does the model have a drop
there, and how big), and the opening width of Sicklerville's crossing in the model vs ~13 m. Pass line unchanged.

### A1 (19 Dec 2026, before the scripted run; written after an unscripted preview, so NOT blind)
What was seen: a read of the four runs' saved ground and top-step water grids against Kyle's photos (no new run, nothing
committed). Pennypack: model creek open under Rhawn St, the trail bridge (~22 m wide vs ~20 m measured) and Welsh Rd; water
drops only a few cm through each; Rhawn St deck-line ground only 0.1-0.2 m above the channel either side (prediction 2 already
looks wrong for Pennypack). Red Clay: at the second road bridge (Mitch Rd, ~75 m below the gauge) the model channel pinches
~20 m -> ~10 m and the water steps down ~0.4 m. Sicklerville: model ground ~0.5 m high under Williamstown Rd, ~0.6 m backwater
upstream, but the gauge cell is on the downstream side.
Changes (because the preview spent the blind prediction, not because of a wanted answer):
- Prediction 2 is withdrawn; the scripted run is a measurement, recorded as post hoc for Pennypack/Sicklerville/Manasquan.
- Add a width reading: model wet top width at the top step through each bridge vs 30-60 m either side, and the head step
  across the bridge (upstream minus downstream wse, 30 m out). Mitch Rd (Red Clay) is added as a named crossing.
- Add the 1D estimate of how much of Red Clay's 0.4 m step a real ~20 m opening would give (energy/Yarnell, stated), so the
  false part of the step is a number.
- Pass line unchanged in form, now on hump OR width pinch: a lead needs a false head step >= 0.3 m at the gauge's own control
  at >= 2 sites, or >= 50 % of e at one site with a rerun plan that leaves the others unchanged. One-site lead = DEV GPU card
  for that site only (Red Clay), never a pass of the exam. Bed-depth hint from Google's profiles is not used (closed data);
  any bed check goes through USGS field measurements (open).
