# EXP-2026-307: is the October 2023 step in the Rockaway Inlet high waters a gauge artefact or a real change in the bay?  (short proposal, T0-T3)

Model / component: FloodSim tidal edge level (input: USGS 01311875)   Owner (thread): "Improve tidal flooding, cycle 2"   Date: 16 Dec 2026   Status: Done (16 Dec 2026)
Champion commit: main ea6fae7 (no model change)   Candidate branch/commit: none (input check), claude/project-thread-727kyj
Flood type (FloodSim only): Tidal
Approval: CPU only, minutes, DEV only, proposal pushed before the street split is computed: standing approval 12 Dec.

What was seen before this was written (EXP-306 follow-up, input check, "station quality first"): high water at
Rockaway Inlet minus the Battery steps from a median 0.081 m to 0.123 m (+0.042 m) at a least-squares break on
2 Oct 2023; Inwood minus the Battery moves only -0.009 m, so Inwood minus Rockaway falls 0.061 -> 0.009 m. In EXP-306
the in-bay gradient (Inwood - Rockaway) and the date were the two strongest inputs, and the date effect vanished once the
gradient was held. The street rows have NOT yet been split at the break.

1. **Question.** Did the Rockaway Inlet record shift by about 4 cm (datum, sensor or site change after the 29 Sep 2023
   storm), or did the bay really change? Kills: "Rockaway Inlet as recorded is a clean edge for replays on both sides of
   Oct 2023". A gauge artefact means every tidal or compound replay after 2 Oct 2023 with tideSite=01311875 (EXP-304 on
   15 Nov 2024, compound's builds) has an edge about 1.6 in too high or too low depending on which side is right.
2. **Prediction.** If artefact: the Hamilton street water surface (lidar ground + FloodNet peak, open-street wet DEV
   readings, EXP-306 rows) measured against the Battery and against Inwood does not change at the break (|change| <=
   0.015 m), while against Rockaway Inlet it changes by -0.03 to -0.05 m. If real: against the Battery it rises by
   0.03-0.05 m. I expect artefact (70 %). Russell St 1 is the only open-street sensor on both sides (102nd and 161st start
   June 2023), so the split uses Russell St 1 alone plus the pooled set with sensor means removed after June 2023.
   With Rockaway Inlet corrected by the step, EXP-301's Rockaway wet median miss (1.64 in) moves by at most 0.4 in,
   and EXP-306's gradient lead weakens to |rho| < 0.4.
3. **Test.** T1 desk: `benchmarks/tidal/edge/gauge_step.py` on ../gauge hw files + edge/street_below.csv; difference of
   medians before/after 2 Oct 2023 with a tide-cluster bootstrap (90 % interval); re-run of EXP-306 and of the EXP-301
   bathtub score with the step removed (Rockaway minus 0.042 m after the break, i.e. the earlier period taken as
   reference; the other choice is reported too).
4. **Pass line.** "Artefact" if the street-minus-Battery change is within +-0.015 m with its 90 % interval inside
   +-0.03 m AND the street-minus-Rockaway change is below -0.025 m with its interval below 0. "Real" if street-minus-
   Battery rises >= 0.025 m with the interval above 0. Otherwise no verdict. On "artefact": recorded as an input fault
   in FASTLOOP and STATUS, every replay using 01311875 after 2 Oct 2023 is flagged, and the next step is to settle which
   side is on NAVD88 (USGS site record; not reachable from the cloud, asked of THE-COW). No default changes here.
5. **Cost.** Cloud CPU, seconds. Cheaper test: none.

## Result (append only, never edit the lines above)
16 Dec 2026 ~01:55Z (`benchmarks/tidal/edge/gauge_step.py`, `gauge_step.json`). Gauge only, one year each side of the
break (706/704 tides): Rockaway Inlet minus Battery +0.040 m, Inwood minus Battery -0.024 m, Inwood minus Rockaway
-0.058 m. Russell St 1 (54 floods before, 49 after): street minus Battery +0.016 m (90 % -0.008 to +0.029), minus Inwood
+0.015 (+0.009 to +0.023), minus Rockaway -0.024 (-0.031 to -0.013). Pooled from June 2023, sensor-centred (36/103):
minus Battery -0.001 (-0.030 to +0.036), minus Rockaway -0.030 (-0.056 to -0.013).
- Pass line: NO VERDICT. Both halves of "artefact" miss by a hair (Battery change 0.0156 against <= 0.015; Rockaway change
  -0.0244 against < -0.025); "real" fails (Battery change below 0.025 with the interval spanning 0). Against the
  predictions: street vs Battery and Inwood |change| <= 0.015: right for the pooled set, just over for Russell St 1;
  vs Rockaway -0.03..-0.05: Russell -0.024 just short, pooled -0.030 inside.
- What it says: the Rockaway Inlet record rose about 4 cm against both neighbours; the Hamilton streets rose about 1.5 cm
  at most. So roughly 60 % or more of the step is not in the streets. A gauge change (datum, sensor or site, perhaps
  after the 29 Sep 2023 storm) is the likelier reading, but a part-real change cannot be ruled out from one sensor.
- Rescore of EXP-301 with the step removed: wet median 1.64 -> 1.57 in (earlier period as reference; bias +0.39 ->
  -0.45 in) or 1.76 in (later period as reference). The earlier period fits the streets better. EXP-306 gate with the
  step removed: gradient no longer a lead (gain 0.07), year not found, wind still a LEAD (0.14 in).
- Consequence (flag, not a fix): every replay with tideSite=01311875 after 2 Oct 2023 may carry an edge up to ~1.6 in
  high; EXP-304 (15 Nov 2024, misses +1.9..+4.8 in, model too deep) is one. Next: the USGS site record for 01311875
  (datum or gauge change notes around Oct 2023), which needs THE-COW (waterdata.usgs.gov is not reachable from the
  cloud). No default changes.
- Addendum 16 Dec ~02:35Z (coordinator asked for the split; EXP-301 rows as reproduced in EXP-308, all 6 sensors):
  Rockaway Inlet wet median miss before the break 1.59 in (100 floods, bias -0.15 in), after 1.83 in (150, bias +0.82 in);
  Battery 4.23 / 4.17 in. Rockaway Inlet wins on both sides, so EXP-301's choice stands; the step shows up as about +1 in
  of bias after 2 Oct 2023.
