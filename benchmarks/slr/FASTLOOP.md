# Sea-level rise: fast loop 1 (written 10 Dec 2026 ~00:20 UTC, before any score was computed)

Project rule 10 (two-speed testing). The question: **does measured sea-level rise act the way FloodSim's sea-level
scenarios assume?** A future can't be scored. What can be scored is the past: the sea has already risen 0.1-0.3 m at US
tide gauges since their records began, and NOAA measured what the high waters and the flood days did in response.

Looked at before this was written: the reply shapes of three CO-OPS calls for Philadelphia (8545240) only (monthly means
1989-2025 exist; hourly heights for 1960 don't; flood thresholds exist). No score, no trend, no other station.
Known from the literature and stated so the rules aren't tuned around it: the Delaware and Cape Fear estuaries are
reported to have growing tidal ranges after channel deepening, so S2 may fail at Philadelphia.

## What FloodSim does (src/compound.js, app/map.js `withCoast`)
A design run holds the tidal edge at `MHHW (tidal epoch) + surge + slrAt(scenario, year)`. `slrAt` is NOAA's 2022
Interagency scenario at the gauge, as metres of rise since the epoch's mid-year (1992 for 1983-2001). Three assumptions:
1. **Today's level is right**: `slrAt('Intermediate', today)` is the rise that has really happened since the epoch.
2. **High water rises with the mean** (superposition): the tide rides on mean sea level unchanged, so MHHW rises by the
   same amount as MSL.
3. **Flooding responds as shifted water**: the days over a fixed flood level in a later period are the earlier period's
   daily highs, lifted by the measured rise.
(The fourth, that still water at the edge spreads over the right ground, is the tidal thread's street-sensor test and a
NOAA Sea Level Rise Viewer comparison, `VIEWER.md`; neither is scored here.)

## Data (NOAA CO-OPS, US government work, public domain)
`monthly_mean` (MSL, MHHW; datum STND), `hourly_height` (verified, STND, GMT days), station `datums.json` and
`floodlevels.json` (`nos_minor`, else `nws_minor`), `slr_projections` + `slr_projectionOffsets` through FloodSim's own
`slrCurves` / `slrAt`. Fetched, cached in `.cache/` (git-ignored) and scored by `score.mjs`.

## Sets (`stations.json`)
- **DEV (10, scored here, then spent):** Philadelphia 8545240 (both Philadelphia report places), Grand Isle 8761724
  (nearest long gauge to the Louisiana tract), The Battery 8518750, Atlantic City 8534720, Sewells Point 8638610,
  Charleston 8665530, Key West 8724580, St. Petersburg 8726520, Galveston Pier 21 8771450, San Francisco 9414290.
- **TEST (12, not fetched, one look when a candidate is ready):** Boston 8443970, Lewes 8557380, Baltimore 8574680,
  Annapolis 8575512, Washington 8594900, Wilmington NC 8658120, Fort Pulaski 8670870, Mayport 8720218, Pensacola 8729840,
  San Diego 9410170, Seattle 9447130, Honolulu 1612340.

## Checks and pass rules (one line each, fixed now)
Windows: full calendar years with ≥ 10 months (monthly) or ≥ 300 days (hourly). W = min(19, floor(n/2)) years; **base** =
the first W usable years served, **late** = the last W usable years ending 2025. 19 years spans the 18.6-year nodal cycle.
- **S1 today's level.** Measured = mean monthly MSL 2021-2025 minus the station's MSL datum (epoch). Model =
  `slrAt('Intermediate', 2023)`. **Pass: median |model − measured| ≤ 0.03 m and every DEV station within 0.08 m.**
  Shown beside it: the same miss for 'trend' (FloodSim's observed-trend option) and for no rise (0).
- **S2 high water rises with the mean.** Δrange = change in (MHHW − MSL) from base to late. **Pass: |Δrange| ≤ 0.03 m at
  ≥ 8 of 10 DEV stations.** Shown: ΔMHHW / ΔMSL per station. A station that fails is a place where FloodSim's future
  high waters are too low (range growing) or too high (shrinking) by about Δrange per ΔMSL of further rise.
- **S3 flood days respond as shifted water.** Threshold = NOAA's minor high-tide-flooding level. Predicted late days/yr
  = base-window daily highs + (late mean MSL − base mean MSL) over the threshold, per year. Observed = late-window days
  over the threshold. **Pass: predicted within a factor of 1.5 of observed, or within 2 days/yr where either is under
  4, at ≥ 8 of 10 DEV stations.** Baseline beside it: no rise (the base window's own count). The shifted-water rule must
  also beat that baseline at ≥ 8 of 10.
- Station with too short a record for a check (n < 20 usable years) is reported as not scored for that check, and the
  counts above are then "of the scored stations", with at least 7 scored required for a verdict.

## What a result means
- All pass: the still-level + scenario method is consistent with a century of measurements at these gauges; the open
  question is only which scenario the future follows (not testable) and where the water spreads (the tidal test).
- S1 fails: the "today" run is set at the wrong height; fix = anchor today to the measured 5-year mean (a switch).
- S2 or S3 fails somewhere: per rule 8, add sea-level terms to the compressor (gridzip-lab `physlib`, domain
  `FLOOD_SEALEVEL`: tidal-range trend, nodal phase, river flow, seasonal cycle, land motion) and run it on the misses
  before changing FloodSim. Candidate fix = a per-gauge range-growth term on top of the scenario, behind a switch.

## Amendments
- **A1 (10 Dec 2026, after the first DEV score; a tool fix, disclosed).** The first score read Atlantic City's S2 as
  +0.129 m. Its served record has one stray year, 1927, whose MHHW − MSL is −1.93 m (a record fault: the high tide
  can't sit below the mean), and that year was in the base window. `score.mjs` now drops any year whose MHHW − MSL is
  more than 0.3 m from the station's median. Verdicts as first scored: S1 fail (median 0.030 m, worst 0.083 m),
  S2 pass 8 of 10, S3 pass 9 of 10. After A1: `results/2026-12-10_dev/`. No pass rule changed.
- **A2 (10 Dec 2026, written before the candidate was scored).** Candidate fix for S1: `slrMeasured` (off by default;
  `measuredRise`, `slrAnchored` in src/compound.js) starts the scenario from the gauge's measured five-year mean sea.
  Scored as a hindcast, **S1c**: anchor on 2016-2020, let the Intermediate curve carry it to 2023, compare with the
  2021-2025 measurement (not used by the anchor). **Keep rule: S1c passes S1's own rule (median ≤ 0.03 m, worst
  ≤ 0.08 m) and its median |miss| is lower than S1's.** Compressor (gridzip-lab Protocol 36) named nothing on S2/S3.
- **A3 (10 Dec 2026, ~17:00 UTC, written and pushed before any of it was computed; Kyle: "go for it").** Tune the
  candidate, then the one TEST look. Seen so far: the DEV scores above only (S1c at a five-year window, one origin).
  - **Rolling hindcast H (DEV only, the tuning score).** Per gauge and origin year E = 2005 … 2020: anchor =
    `measuredRise(years = N, end = E)`; prediction for the five years after it = anchor + c · (Intermediate(E + 3) −
    Intermediate(anchor year)); truth = mean MSL of E+1 … E+5 (≥ 4 years) above the datum. Score = the median over gauges
    of each gauge's median |miss| (every gauge weighs the same). Origins overlap, so the 160 misses are not independent;
    the compressor's null test shuffles whole gauges.
  - **Knobs, by Bayesian optimization (gridzip-lab `physlib.bo_loop`, 12 runs, the current setting N = 5, c = 1 given as
    the first run):** N, the averaging window, 1 … 15 years (rounded); c, how much of the scenario's rise is carried
    from the anchor to the target, 0 … 2 (c = 1 is the code as it stands, c = 0 is "the sea stays where it was").
  - **Adopt rules (one line each):** the window changes from 5 only if H falls by ≥ 0.003 m against (5, 1) and N is not
    on a bound; c ≠ 1 becomes a switch only if it lowers H by a further ≥ 0.005 m. Otherwise the pin is N = 5, c = 1.
  - **Compressor at the best setting** (gridzip-lab Protocol 37): the misses against sea-level forecast terms (nodal
    cycle, the anchor years standing high or low, the gauge's own trend against the scenario's, recent acceleration,
    lead), gauges as folds and null blocks. A named term that transfers = a new off-by-default switch for the next round.
  - **TEST, one look, after the pin is committed** (`node score.mjs test`, the 12 gauges, never fetched before). The
    numbers quoted from here on are these. Rules: **S2** |Δrange| ≤ 0.03 m at ≥ 80 % of scored gauges; **S3** within the
    factor-1.5 / 2-day rule and better than no rise, each at ≥ 80 % of scored gauges; **S1** (expected to fail as on
    DEV) median ≤ 0.03 m and worst ≤ 0.08 m; **S1c at the pinned window** passes S1's rule and has a lower median than S1.
    **Pin decision: `slrMeasured` is recommended to CHI for reports only if S1c passes on TEST.** H at the pin on TEST is
    reported beside it (raw Intermediate curve as the baseline), not a pass rule.
- **A4 (10 Dec 2026, after tuning round 1, before round 2).** The compressor step is gridzip-lab **Protocol 43** (37 was
  taken). Round 1: BO best N = 4, c = 1.13 gains 0.0024 m on H, under the 0.003 m rule: no change. The compressor's
  lead (the anchor years standing high fall back toward the gauge's long trend; did not transfer across gauges) becomes
  knob **s** for round 2: anchor pulled a share s toward the gauge's 30-year trend line. Adopt only if the
  leave-one-gauge-out H beats the built setting by ≥ 0.003 m (Protocol 43 A1). TEST rules unchanged; "the pinned
  window" in A3 means the pinned (N, s).
- **A5 (10 Dec 2026, after tuning round 2 on DEV, before TEST was fetched): the pin.** Round 2 (gridzip-lab
  `results/physics/sealevel_p43_round2.json`): leave-one-gauge-out H 0.0144 m against 0.0182 m as built, a gain of
  0.0038 m, so the change is adopted. Grid best N = 11, s = 0.1 (H 0.0112 m); BO's 16 runs found N = 11, s = 0.5
  (0.0121 m). The pull toward the trend line is worth 0.0001 m at N = 11, far under the 0.005 m a new switch must
  earn (A3), so **s is not built: the pin is an 11-year window, no pull, c = 1** (`SLR_ANCHOR_YEARS = 11`; a deviation
  from Protocol 43 A1's "lower of the two bests", toward the simpler model, disclosed). The compressor names nothing at
  the pin. Honest size of it: the long-window gain is 3-4 mm on DEV, the table is bumpy at that scale, and Charleston
  gets worse. So one more rule, fixed now: **TEST reports H at N = 11 and at N = 5; if H(11) is not lower there, the
  window goes back to 5** and S1c's quoted TEST number is the N = 5 one, flagged as chosen on TEST.
- **A6 (10 Dec 2026): the TEST look, once** (`results/2026-12-10_test/`, FloodSim f07e17b, 12 gauges).
  | check | rule | TEST result | verdict |
  |---|---|---|---|
  | S1 today's level, plain Intermediate curve | median ≤ 0.03 m, worst ≤ 0.08 m | median 0.022 m, worst 0.063 m (Honolulu); model high at 10 of 12 | **pass** (failed narrowly on DEV) |
  | S2 high water rises with the mean | ≥ 10 of 12 within 0.03 m | 12 of 12 (largest +0.027 m, Wilmington NC) | **pass** |
  | S3 flood days from lifted old tides | ≥ 10 of 12 close and ≥ 10 better than no rise | 10 close, 12 better than no rise (misses: Wilmington 0.5 predicted vs 3.0, Honolulu 3.4 vs 7.8) | **pass** |
  | S1c measured-sea start, 11-year window (the pin) | passes S1's rule, median below S1's | median 0.011 m, worst 0.034 m | pass |
  | H, rolling hindcast (A5's rule) | H(11) lower than H(5) or the window goes back | H(11) 0.0192 m, H(5) 0.0175 m, plain curve 0.0178 m | **11 years withdrawn** |
  | S1c at the 5-year window (quoted, chosen on TEST per A5) | as S1c | median 0.015 m, worst 0.056 m | **pass** |
  **What it means.** The method holds on gauges it had never seen: the tide rides on the mean sea, and old tides lifted
  by the measured rise give the flood days. `slrMeasured` passes its rule and is **recommended to CHI for coastal
  report runs**, at its five-year window. Its size, plainly: on TEST's rolling hindcast it is no better than the plain
  curve (0.0175 vs 0.0178 m); it earns its place where NOAA's curve sits far from the gauge (Gulf: Galveston and Grand
  Isle 0.08 m on DEV; Honolulu 0.06 m on TEST), not at a typical gauge. The DEV-tuned 11-year window did not hold up
  (gridzip-lab Protocol 43): a 4 mm gain found by tuning on 10 gauges was noise. `SLR_ANCHOR_YEARS` is back to 5.
  TEST is now spent. SEALED: none drawn yet; a final exam would need new gauges.

## Amendment A7 (10 Dec 2026, 2:45 PM ET): first tide-on-land runs, Louisiana tract box. Written before any run.

What has been seen: still-water fills only (in-box 1 m, regional 10 m and 1 m lidar, NOAA's viewer). On 1 m lidar the lake
reaches the box at 1.76 m NAVD88 and the site at 1.85 m. One-system check on `claude/project-thread-9b8l11` merged with this
branch: unchanged (stage 3 of 12, local 10 of 12). No FloodSim run with a tide edge has been made at this place.

Runs (project `POC-Tract-LA-0703-box`, one build, FloodSim 5a8a0d6, `coastFallback` on, `slrMeasured` on, `coastSpill` 1.76,
no rain, Buildings scenario): L1 peak edge level 1.91 m (the gauge record, Isaac 2012); L2 100-year high water in 2050,
Intermediate (2.69 m). Daily-tide levels are not run: they hold no edge cells, so they would show nothing.

This is a known-answer check of the tide edge on real ground, not a test against a measured flood. Rule, per run:
(a) `tide.edgeCells` > 0 and the edge peak within 0.02 m of the level asked; (b) peak water level at the site point is not
above the edge peak + 0.05 m; (c) share of open cells wet at peak is not above the still-water share for that level + 5
points (63 % at 1.91 m, 100 % at 2.69 m); (d) surface books close to 1e-6. Reported, not judged: how far below still water
the run stays (a tide cycle may be too short to fill the block), time for water to reach the site, and what the 16 outlets do
(they are free outlets below the tide, a known gap). Pass = (a) to (d) on both runs. Nothing is kept or pinned from this.

## A7 result (11 Dec 2026, 12:13 AM ET): FAIL

Two runs on THE-COW's GPU at the back of the flood queue, FloodSim 5a8a0d6, project `POC-Tract-LA-0703-box`. No rain is not
possible in a batch, so each run had the smallest storm (5 mm/h for 5 min, 0.4 mm) and then 12 h.

| check | L1, edge 1.91 m | L2, edge 2.69 m |
|---|---|---|
| (a) edge level as asked | 1.910 m on 3,101 cells: pass | 2.688 m on 3,180 cells: pass |
| (b) site peak <= edge + 0.05 m | site dry: pass, weak | 2.744 m against 2.738 m: fail by 6 mm |
| (c) wet share <= still water + 5 points | 67 % against 68 %: pass | 99.8 %: pass (the limit could not fail) |
| (d) surface books within 1e-6 | 1.3e-4: fail | 2.0e-4: fail |

Reported, not judged: site depth 0 (L1) and 1.14 m peak, 1.09 m settled, level with the lake (L2); water reached the site in
about 4 min in L2; the 16 outlets carried off 842,000 m3 (L1) and 1,122,000 m3 (L2), 19 and 26 m3/s, and let no water in;
SWMM continuity -0.025 % and -0.016 %; run time 32 and 50 min. `benchmarks/compound/verify.mjs --want coast` OK on both.

Findings.
1. **Free outlets below the tide are a sink.** The box's 16 off-site outlets sit 0.85 to 2.87 m below datum and are modelled
   as free outlets, so with a lake on the edge they drain it at 19 to 26 m3/s for the whole run. In L1 the water nearest the
   site stood at 0.56 m, 1.35 m under the lake, and the site stayed dry where still water would stand 0.31 m deep. L1's dry
   site is an artefact of this, not a flood result. A tide-on-land run needs the outlets held at the edge level (the tidal
   thread's tide-gated off-site outlets) or a drains-off twin.
2. **Surface books with a tide edge.** Neither run meets 1e-6, and none of 34 other saved tide-edge runs on THE-COW does
   (2e-6 to 2e-4). The cause is not found. The mark is not changed; it is a finding for the stage-edge accounting.
3. **Start-up wave.** The edge stands at full height against dry ground from the first second. L2's 6 mm overshoot at the
   site is probably that wave (the site settles to the lake level to 0.1 mm), but the run saves no time of peak, so this is
   not proven. `stageRamp` exists on the compound branch; a tide-on-land run should use it.
4. Rule (c) could not fail at L2 (limit above 100 %), and rule (b) is empty when the site stays dry. A rerun needs a rule
   with teeth: settled depth at the site within 0.05 m of still water, with outlets held.

Nothing is kept or pinned. Scores and maps are on THE-COW (`sparc-scratch\slr-la\box\runs\`).
