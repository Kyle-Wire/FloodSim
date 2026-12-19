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
