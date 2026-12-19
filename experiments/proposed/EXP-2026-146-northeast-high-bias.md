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

### A1 (19 Dec 2026 ~17:00Z, before any depth or e comparison; inputs only seen: flight dates, c8/exp146 514a2eb)
T0 found a flight day at only 2 of 4 gauges (Red Clay 6 Apr 2014, Sicklerville 22 Apr 2015; Pennypack PA_17County_D24 and
Manasquan NJ_NE6County_B23 have no published point clouds, so no day). Candidate (a) can't rank 4 sites. Change:
- **(a)** stays, but only as a 2-site check (Red Clay, Sicklerville), reported, not part of the pass line.
- **New (c), gauge-free for all 4:** bankfull depth from a published regional curve, D_bf = a·A^b (A = drainage area from rt1
  areaKm2). Use the Piedmont curve for Pennypack and Red Clay, and the Coastal Plain curve for Manasquan and Sicklerville. Use
  the USGS/state reports, opened and cited in T0 with their ± band. Carve depth = D_bf minus the DEM's channel depth below bank
  at the gauge cell (from the run's own grid; bank = the EXP-102 bank pick).
- **Pass line, replacing item 4's first clause:** Spearman of e vs (b) or (c) >= 0.8 over the 4 DEV sites, AND the T1 Manning
  forecast within ±40 % of e at Pennypack and Red Clay. The rest is unchanged: gate, compressor term, DEV-only GPU proposal,
  Pennypack down >= 0.5 m, no site below -0.3 m.
- **A1 correction, 19 Dec ~17:05Z, before any computation.** There is no "EXP-102 bank pick": EXP-102 used regional widths,
  not a bank read off the DEM. That was my wording error. The bank rule is fixed here. Along the run's own gauge-section line
  (the "gauge section" faces in the run's control lines), on that run's 2 m solver ground:
  - channel low = the minimum ground;
  - each bank = the maximum ground within W_bf/2 + 20 m of the low on that side, where W_bf comes from the same report's
    bankfull width curve;
  - bank = the lower of the two banks;
  - DEM channel depth = bank − channel low.
  The curves are Cinotto 2003 (Piedmont) and Krstolic & Chaplin 2007 (Coastal Plain). If a report can't be opened, use
  Clune, Chaplin & White 2018 (USGS SIR 2018-5066, noncarbonate setting incl. Cinotto's Piedmont data):
  D = 0.91·DA^0.321 ft (DA mi², R² 0.73). It is opened and cited, and serves the Piedmont pair only.
- **A1 second correction, 19 Dec ~17:20Z, before any comparison with e.** Inputs seen so far: the DEM depth (1f5ae48) and the
  Piedmont fallback D_bf of about 1 m (bankfull146-piedmont-fallback.json). The regional curve gives bankfull MEAN depth, while
  bank minus low is a MAXIMUM depth, so (c) as written would compare a mean with a maximum. Fixed rule:
  - DEM mean depth = the mean of (bank − ground) over the gauge-section cells within W_bf/2 of the channel low;
  - carve = max(0, D_bf − DEM mean depth).
  A carve of 0 at a site means the lidar channel is already as deep as the regional curve says. The pass line is unchanged.
  The RC's "bank" (highest cell within 35 m) can pick a valley wall: at Manasquan the left side is 12.3 m vs 3.66 m. The
  lower bank is used, as the rule already says.

## Result (19 Dec 2026, CPU; inputs 514a2eb, 1f5ae48, ce398b6, e33304d; Kyle typed OK for the PDFs and stage pull)
- (a) flight-day water depth (2 sites): Red Clay 0.21 m, Sicklerville 0.16 m above the lidar channel low. The lidar hid ~0.2 m.
- (c) regional bankfull mean depth: Cinotto 2003 Piedmont 0.912·A^0.339 ft (R² 0.72); Krstolic & Chaplin 2007 Coastal Plain
  1.145·A^0.273 ft (R² 0.87). D_bf vs DEM mean depth gives carves of Pennypack 0, Red Clay 0, Manasquan 0 (<= 0.11 in band) and
  Sicklerville 0.33 m (0.10-0.68).
- Pass line: Spearman of e (+1.43 / +0.62 / +0.20 / +0.17) vs carve (c) = -0.77, and vs (b) = n/a (flight-day flow at only 2
  sites). T1 forecast: a zero carve at Pennypack and Red Clay gives 0 m against e 1.43 / 0.62. **FAIL.**
- Per item 4, **the high bias is not mainly missing bed depth**: the lidar channel is already deeper than the regional bankfull
  depth at 3 of 4 gauges. No carve GPU proposal, and no compressor carve term. Prediction (rank match, >= 50 % at the high sites)
  WRONG.
- Post hoc only (not a lead; n 4, no gate): e ranks with the model's own DEM channel mean depth (Spearman 0.80).
- Next: roughness and floodplain n (EXP-147 proposal), CPU first: a level-vs-n sensitivity on each DEV site's own section.
