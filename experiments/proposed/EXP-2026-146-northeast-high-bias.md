# FloodSim/EXP-2026-146: why the river model reads high at the Northeast gauges (T0-T1, CPU, no GPU)

Proposed 19 Dec 2026 (River thread), under the standing approval for T0-T2 CPU work (rule 9). The coordinator asked for it on
19 Dec 16:27Z: no GPU until Kyle rules on the pin exit.

**Facts (all scored once, each by an independent verifier):**

| Site | Bucket | Median e |
|---|---|---|
| Pennypack 01467048 | DEV | +1.43 m (EXP-120 / EXP-144 g100) |
| Red Clay 01480015 | TEST, now spent | +0.62 m (EXP-144 A3/A4) |
| Manasquan 01408029 | TEST, spent | +0.20 m (EXP-139) |
| Sicklerville 01410784 | DEV | +0.17 m (EXP-136 / EXP-144) |

All four are high. The leading cause from cycles 2-3 (EXP-101/102/104) is the bed deficit: lidar sees the water surface on the flight day, not the bed, so the channel is too shallow and the model reads high. None of these four gauges is in c3/flightdepth/flightdepth.json yet.

1. **Question.** Does the flight-day water depth at each gauge explain the size of e? Rank by (a) flight-day depth and (b) the EXP-102 gauge-free Manning depth at the flight-day flow.
2. **Prediction (before computing).** The ranking of (a) and (b) matches e's ranking, with Pennypack deepest. A Manning estimate of how much a carve would lower the level takes away ≥ 50 % of e at Pennypack and Red Clay, and ≤ 0.2 m at Manasquan and Sicklerville.
3. **Test.**
   - T0: the 3DEP project flight date at each gauge, plus the USGS IV stage and flow on that day. Fetched on THE-COW, because the cloud can't reach USGS.
   - Flight-day depth = stage on the flight day minus the DEM channel low at the gauge cell. Where HYDRoSWOT has a surveyed bed, take the deficit too.
   - T1: Manning normal depth through the run's own gauge section (2 m grid, n from the run), with and without a carve of the flight-day depth. Δlevel at each scored step flow.
   - Write the residual table (site as group, bucket per row, spent rows labelled) and run physlib residuals.gate. With 4 groups it is underpowered, and that will be said.
4. **Pass line.** The lead stands if the Spearman of e vs (a) or (b) is ≥ 0.8 (all 4 in rank order or one swap), AND the forecast Δlevel is within ±40 % of e at the two high sites. Pass leads only to a written GPU proposal for Kyle (DEV sites only: Pennypack + Sicklerville carve reruns). Fail means the high bias is not mainly bed depth; the next look is roughness and the floodplain n.
5. **Cost.** CPU only, under 1 h, DEV only plus spent rows labelled spent. No gauge is read for scoring.

**Manasquan rescore question (for the coordinator / Kyle).** Manasquan's TEST look was spent by the EXP-139 verifier (18 Dec). Rescoring it on the EXP-144 walled-area layout would be a second look at data already seen. Under the test ledger that is spent data and not a blind test: it could show the layout reproduces +0.20 m (like the Pennypack/Sicklerville item 6(b) DEV checks), but it can't count as a fresh exam. Red Clay is spent in the same way now.

**Added 19 Dec 16:40Z, before any result (Kyle asked for recommendations; coordinator notes).**
- Prior forecast to score against: the compressor record's G36 bed-survey probe forecast (gridzip-lab physics/sweep38/
  calibration.py): a full carve (K = 1) gains 0.08 m; a partial carve (K ~ 0.4) gains 0.52 m (0.14-1.06). The G1 full carve failed
  before, and G3 roughness partly stands in for the missing bed, so any carve rule is set jointly with channel n, not alone.
- After T0-T1: write the carve depth as a gridzip-lab compressor domain term (flight-day depth and a regional bankfull
  hydraulic-geometry depth from drainage area, with a ± range), fit on DEV only (Pennypack, Sicklerville). Run the lead through
  physlib.residuals.gate (group = site) before any GPU proposal. A compression gain is a screen, never proof.
- GPU proposal (to Kyle on a card): one rule for both DEV sites; pass = Pennypack moves down from +1.43 m by >= 0.5 m AND
  Sicklerville stays >= -0.3 m (no over-dig, EXP-104's failure). Fresh blind gauges: re-screen the in-region gauges that failed
  EXP-116-119/139 stage 1 only for leaks, on the EXP-144 walled-area layout (CPU).

**Bucket change 19 Dec 16:39Z (coordinator, after Kyle asked "why can't we try running it again on the used gauges?").** Red
Clay and Manasquan move from spent TEST to DEV: the carve rule is fit and checked on all four sites (Pennypack, Sicklerville,
Red Clay, Manasquan), with leave-one-site-out reported. The pass line in the addition above applies to all four: Pennypack moves
down >= 0.5 m, and no site ends below -0.3 m. Any score on these four is DEV. The final grade needs fresh in-region gauges.
