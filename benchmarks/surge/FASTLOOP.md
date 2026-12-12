# Storm surge fast loop (coastal P4)

*Written 10 Dec 2026, before any FloodSim run at these sites. Disclosure: the no-model baseline below (tide-gauge peak
against every Sandy mark) and the two data-only fixes scored on it were computed the same evening, before the pass rule
was written down. They read every Sandy mark's elevation, so Sandy 2012 is a spent DEV event as a whole; its TEST and
SEALED boxes are held out only in the sense that no model has been run on them.*

Why: FloodSim holds a water level on tidal edge cells (`src/compound.js`, `src/history.js`) and reports will show
NOAA's 100-year high water as a labelled scenario (CHI D96). None of it has been compared with a surveyed flood mark.
FloodSim has no wind setup inside its box, no waves and no breach, so a surge test asks two separate questions:
1. **Edge level:** is the tide gauge's level the right water level for this block? (No model needed.)
2. **Spreading:** given that level on the edge, does FloodSim put the right water at the marks?

## Data
- USGS Short-Term Network high-water marks, Sandy 2012: 910 marks (902 coastal, all NAVD88), `data/sandy-hwms.json`,
  fetched on THE-COW by `fetch.mjs` from api.waterdata.usgs.gov/stnservices (US government work).
  `data/stn-events.json` holds mark COUNTS by event and state, no elevations, for choosing exam events.
- NOAA CO-OPS verified 6-minute water levels, 28-31 Oct 2012, `data/sandy-coops-peaks.json` (public domain).

## Step 0: the no-model baseline (`baseline.py`, done)
Error = gauge peak − mark. Nearest gauge with a complete record, marks within 60 km (the app's limit):

| Marks | n | Median miss | Median error | Within 1 ft |
|---|---|---|---|---|
| All within 60 km | 836 | 0.27 m (10.7 in) | 0.00 m | 55 % |
| Within 20 km of the gauge | 378 | 0.18 m (7.1 in) | −0.01 m | 68 % |
| Within 10 km | 190 | 0.15 m (5.8 in) | −0.01 m | 73 % |
| Open ocean shore | 61 | 0.64 m (25 in) | −0.22 m | 33 % |
| Bay or harbor | 374 | 0.25 m | −0.03 m | 58 % |
| Sound | 74 | 0.31 m | −0.08 m | 49 % |
| Tidal river or creek | 322 | 0.27 m | +0.09 m | 58 % |

Every model run is scored beside this row for its own marks. A run that cannot beat the gauge peak adds nothing.

**Finding F-S1 (data fault in the replay).** Sandy Hook (8531680) stopped reporting at 23:36 UTC on 29 Oct at 3.18 m,
on the rising limb; The Battery peaked at 3.44 m at 01:24 UTC. The replay takes the nearest gauge and `levelAt` holds
the last reading, so a box nearest Sandy Hook gets a clipped surge that never recedes. 111 marks are nearest Sandy
Hook: with the app's gauge their median miss is 0.61 m (bias −0.24 m); with the nearest complete gauge 0.46 m (−0.07 m).

## Fixes (each off by default; off is the app as it was)
| Key | Switch | What | State |
|---|---|---|---|
| S1 | `wlGuard` | a gauge whose highest reading sits at the end of its record or beside a gap of over an hour is skipped for the next nearest complete record within 100 km (`recordFault`, `tideGaugesNear`; `tests/run-surge-tests.mjs`) | built; data-only gain 0.14 m at the 111 clipped marks |
| S2 | `wlBlend` | blend the complete gauge records within 85 km by distance^-2.1 (`blendWaterLevels`; variant S2 = S1 + blend). Came from the BO + compressor loop: Protocol 33 named `gauge_gradient`; Bayesian optimization then tuned power and reach in 12 tries on the Sandy marks (gridzip-lab Protocol 35): 0.273 → 0.234 m (10.7 → 9.2 in) over 836 marks, NY 0.23 → 0.15 m, CT 0.20 → 0.16 m, NJ and MA barely move, better in 4 of 5 held-out state folds, neither knob on a bound. At the tuned setting the compressor names nothing that transfers. The fit is on gauge peaks, on DEV | built, off by default; model run pending |
| P | `drainSrc network` | the synthetic sewer under a surge (outfalls below the water) | existing switch |

Not fixable by a switch: waves on the open coast (the open-ocean row). Those marks are scored apart and the report
label says so.

## Sites and split (`select.py`, by rule)
Coastal marks outdoors, quality Fair or better, within 60 km of a complete gauge, binned to 0.03° × 0.04° cells; a cell
with 3 or more marks is a site, its box the marks' bounds plus 300 m (0.6 to 1.7 km half-width). 43 sites. Within each
water class, in id order, sites take DEV, TEST, SEALED in turn: 15 DEV, 15 TEST, 13 SEALED. The fast loop uses 8 DEV
sites (seed 31): one drawn from the clipped-gauge boxes first, then a draw spread over the water classes.

## What is scored (`score.mjs`)
At each of the site's marks: the model's highest water level within 3 m against the mark (the app's own scorer;
indoor marks and marks under decks are skipped by it), and wet or dry. Beside it, the gauge-peak baseline at the same
marks. A run with no tide on its edges is a setup fault, not a score.

## Pass rule (one line, written before any model run)
A variant is KEPT if the median |miss| over the fast-loop marks falls by at least 1 in against the current model and
the wet share does not fall; the model is ready for its TEST exam at median |miss| ≤ 1 ft with median error within
±8 in and no more than 2 in worse than the gauge-peak baseline at the same marks.

## Order
1. Probe (4 short runs): A at NY-1356--1850 (East River, Battery 2 km), CT-1372--1828 (sound, Bridgeport 6 km) and
   NJ-1348--1856 (Raritan Bay, clipped gauge), plus S1 at NJ-1348--1856. Widen to the 8 sites only on a clean probe.
2. Compressor on the model's misses (gridzip-lab `physlib/surge_terms.py`, `physics/flood_surge_p33.py`).
3. Exam events, chosen from counts only: the brief named Ida 2021 in Louisiana, but STN holds 3 coastal Ida marks
   there. Surge candidates with marks: Michael 2018 (FL Panhandle, 480 coastal), Isabel 2003 (MD and VA, 312), Isaac
   2012 (LA and MS, 113), Laura 2020 (LA, 15). The compound thread keeps Florence 2018, Matthew 2016, Irma 2017, Harvey
   2017 and Ian 2022 (agreed 10 Dec): surge does not read them. A final exam needs 30 or more fresh sites from events
   other than Sandy.

## One system (compound thread's INTERFACE.md, FloodSim branch claude/project-thread-9b8l11)
Surge, tidal and sea-level rise share the coast block. Every surge fix is an app input that is off by default; after a
change to the stage edge run `node benchmarks/compound/run.mjs --check`; check each real run with
`node benchmarks/compound/verify.mjs <run folder> --want coast,surge` (a tide that finds no edge water quietly becomes
a free outfall). With drains on, `localTail` (that branch) is the variant to try beside P.

## Amendment P2 (10 Dec 2026, written before any P2 run): rivers and far-from-gauge sites, and S2 in the model
Why: the compressor sweep (gridzip-lab Protocol 37) found the gauge-peak baseline misses most up tidal rivers and
creeks and far from the gauge, and that the `gauge_gradient` term does not survive a null that keeps each gauge's marks
together. Probe 1 so far: next to The Battery the model equals the baseline (0.06 vs 0.05 m); at Stratford CT the model
beats it (0.07 vs 0.21 m). P2 asks where the model earns its keep and whether S2 helps inside the model.
- A runs (5): NJ-1348--1857 (river, 34 km from a complete gauge), CT-1371--1835 (river, 16 km), NY-1358--1851 (river,
  7 km), CT-1375--1821 (river, 32 km), NY-1363--1839 (bay, 22 km).
- S2 runs (4, `wlGuard` + `wlBlend`): NJ-1348--1856, NJ-1348--1857, CT-1372--1828, CT-1371--1835.
- One-line rules. Model vs baseline: the model "earns its keep" on rivers and far sites if its median |miss| over the
  P2 A marks is at least 1 in below the gauge-peak baseline at the same marks. S2: KEEP if median |miss| over the four
  S2 sites drops at least 1 in against the same sites' A (NJ: S1) runs and no site grows by more than 3 in.
- After P2 the model misses (measured minus model, per mark) go to the compressor with nulls clustered by gauge
  (`guards.analyse(null_clusters=gauge)`), and any named term becomes the next switch for `physlib.bo_loop`.

## Results, probes 1 and 2 (10 Dec 2026; scores in `results/2026-12-10-03-39.json` and `results/2026-12-10-15-43.json`)
Wet marks only; a mark the model leaves dry is listed apart (its model value is ground, not water).

| Site | Water | Run | Edge peak (m) | Wet marks | Model median miss (m) | Gauge-peak baseline (m) |
|---|---|---|---|---|---|---|
| NY-1356--1850 | East River | A | 3.438 | 4 of 4 | 0.06 | 0.05 |
| NY-1358--1851 | Hudson side | A | 3.438 | 7 of 7 | 0.26 | 0.27 |
| CT-1372--1828 | sound | A / S2 | 2.836 / 2.837 | 3 of 3 | 0.07 / 0.07 | 0.21 |
| CT-1371--1835 | tidal river | A / S2 | 2.836 / 2.867 | 1 of 3 | 0.27 / 0.23 | 0.27 |
| NJ-1348--1857 | tidal creek | A / S2 | 3.175 / 3.319 | 1 of 3 | 0.96 / 0.83 | 0.71 |
| NJ-1348--1856 | Raritan Bay | A / S1 / S2 | 3.175 / 3.438 / 3.317 | 3 of 5 | 1.70 / 1.70 / 1.70 | 0.98 |

- Model vs baseline (P2 rule): 9 wet marks at the three P2 A sites, model 0.267 m, baseline 0.273 m, gain 0.2 in.
  FAIL: the model does not earn its keep on rivers and far sites. It carries the nearest gauge's level in unchanged;
  it beats the baseline only at Stratford. Over all six A sites: 19 wet of 27 marks, 0.24 m model, 0.245 m baseline.
- S2 (P2 rule): 8 wet marks pooled over the four S2 sites, 0.301 m (A, NJ-1348--1856 S1) to 0.283 m (S2), gain 0.7 in,
  no site worse. DROP by the rule (under 1 in). Read by site medians the gain is 3.3 in, but it rests on two single
  marks, and at NJ-1348--1857 most of it is the guard (Sandy Hook to The Battery), which had no S1 run there.
- Blending time series lowers the peak (The Battery 3.438 m, blend 3.317 m at Raritan Bay) because the gauges peak at
  different times. Protocol 35 tuned a blend of peaks. If the blend is tried again it must keep the peak.
- S1 `wlGuard`: KEEP as a data fix (17.0 vs 19.0 in at the 87 marks nearest the dead gauge, no model needed); in the
  model it changes the edge by 0.26 m at Raritan Bay and no mark, because those marks sit behind 3.6 to 4.0 m ground.
- Raritan Bay is an edge-level miss: marks record 3.96 to 4.42 m, no NOAA gauge read above 3.44 m (`nj_crest.py`).
- Scorer caution: at CT-1371--1835 the two "dry" marks' model value rose with the edge level (2.841 to 2.877 m), so
  they sit at the water's edge and behave as wet; treat that site as 3 marks at about -0.27 / -0.23 m.
- Cost: 15 to 40 min a run at 2 m for boxes under 3 km2; NY-1358--1851 (9.3 km2) took 4.7 h. Two large A boxes
  (CT-1375--1821, NY-1363--1839) were dropped under the 10 Dec rule (sandbox first, sites specific to the issue).

## S3: reanalysis lift (`wlLiftM`, NOAA CORA), data check only so far
`cora_check.py`: edge = nearest complete gauge peak + (CORA at mark - CORA at gauge). 812 marks: 10.7 to 7.6 in
(tidal rivers 10.6 to 6.5; NY 9.4 to 6.0; CT 7.5 to 5.2; NJ flat; RI worse 8.6 to 10.4). Raritan Bay 0.52 to 0.44 m:
fails the second half of its pre-written rule (under 0.25 m). Built as a test switch on Kyle's word (10 Dec);
per-site lifts in `data/cora-lift.json` are small where the model missed most (Raritan +0.09 and +0.14 m against
about 0.5 m needed). gridzip-lab `physics/flood_surge_p38.py` (null clustered by gauge): after the lift nothing is
named reliably; the dead-gauge zone (84 marks) keeps a 0.38 m median miss against 0.17 m elsewhere. No model run yet.
Next probe, if run: small tidal-river or far-from-gauge boxes with a real lift, forecast written first.

## S4: USGS storm-tide sensors as the local sea level (10 Dec 2026, Kyle's card "Fetch USGS Sandy sensor levels")
Source: USGS Open-File Report 2013-1043, Tables 3 to 5 (public domain), `fetch-sensors.py`, `data/sandy-sensor-peaks.json`
(250 water-level peaks in NAVD88; 13 NGVD29 gauges and 9 wave sensors left out).
Data check (`sensor_check.py`, rule in its header, written first): nearest sensor at least 0.5 km from the mark, 836
marks: 10.7 to 6.6 in (NY 9.0 to 4.6, NJ 14.6 to 8.1, CT 7.8 to 6.0, far from a gauge 13.5 to 7.0, open ocean 25.3 to
19.4). Raritan Bay 20.6 to 14.8 in: FAILS the second half of the rule (under 0.25 m), so DROP as written. The 28
Raritan marks scatter 8 in around their own median, so 0.25 m was close to the floor there.
Sensors exist only for storms USGS instrumented: this is a test tool that takes the edge-level error out so the model's
own physics can be scored, not an input a report can use for a future storm.

### Amendment P3 (written before any run): S4 in the model at the three edge-limited sites
Variant S4 = `wlGuard` + `wlLiftM` from `data/sensor-lift.json` (mean peak of up to 3 USGS sensors within 5 km of the
box centre minus the gauge peak; chosen by distance to the box, never by the marks).
Runs (3, about 1.5 h): NJ-1348--1856 (+0.41 m, edge 3.85 m), NJ-1348--1857 (+0.49 m, edge 3.93 m), CT-1371--1835
(+0.28 m, edge 3.12 m).
Forecast: CT-1371--1835 all 3 marks within 0.05 m (now 0.23 to 0.27). NJ-1348--1857 marks flood, median miss about
0.1 m (now 0.83 wet, 2 dry). NJ-1348--1856: mark 6162 floods (crest 3.58 m), marks 6160 and 6159 stay cut off behind
the 4.02 m crest, so the site median stays above 1 m.
Rule: the model "passes with the right edge" if the median |miss| over all 12 marks at the three sites (dry marks
scored at ground) is under 0.30 m and at least 2 of the 3 forecasts hold. A fail at NJ-1348--1856 alone points at
the crest (lidar ground or a missing opening), not the edge.

### Result, probe 3 (10 Dec 2026, evening; `results/2026-12-11-00-50.json`, which replaces `2026-12-10-15-43.json`)
Scorer fixed first: a dry mark's ground now comes from the lidar ground in calibration.csv (it had used nearby model
water). Of the six marks dry in probe 2 only 5966 and 6113 can be wet at their surveyed level; 5967, 6098, 6173 and
6116 were surveyed at or below the lidar ground.

| Site | Edge before / S4 (m) | Marks, model minus surveyed (m), before to S4 |
|---|---|---|
| CT-1371--1835 | 2.836 / 3.118 | 5966 -0.27 to +0.15; 5967 -0.30 to +0.12; 5968 -0.27 to +0.15 |
| NJ-1348--1857 | 3.175 (A) / 3.929 | 6114 -0.96 to -0.22; 6098 +0.02 to 0.00; 6113 -0.11 to -0.06 |
| NJ-1348--1856 | 3.438 (S1) / 3.851 | 6162 -0.33 to -0.11; 6160 -2.12 and 6159 -1.70 unchanged; 6173, 6116 +0.38 (ground) |

- Rule, part 1 (median |miss| under 0.30 m): MET, 0.15 m over the 11 scorable marks (before 0.34 m; nearest complete
  gauge peak 0.52 m). Mark 6161 is under a deck, so 11 not 12.
- Rule, part 2 (2 of 3 forecasts hold): NOT MET as written. Westport overshot (+0.15, forecast within 0.05); Keyport
  creek's median is 0.11 m as forecast but only one mark counts as wet; Keyport bay did what was forecast for 6162,
  6160 and 6159, but the site median is 0.38 m, not above 1 m. Verdict by the rule: FAIL, with the level part met.
- Reading: where the surge can reach a mark, the right sea level on the edge brings the model within 0.1 to 0.2 m.
  Marks 6160 and 6159 never see surge in any variant (identical to the mm while the edge rose 0.68 m): ponded rain
  behind a 4.02 m crest, 0.17 m above this edge. Earlier "wet-mark" scores at that site were not measuring surge.
- Open, CPU only: (1) Westport's water stands 0.14 m above its own edge level in S4 only (flat in A and S2, flat at
  both Keyport sites): possible model error with a steeper edge record; (2) sensor SSS-NJ-MID-001WL (3.57 m, peak
  23:03 UTC) reads 0.5 m under its neighbours and may have stopped early, pulling both Keyport lifts down; settle from
  its own record, not from the marks; (3) is the 4.02 m crest at 6160 and 6159 real or a missing opening.
- The lift's source label no longer says "NOAA CORA" for every lift (`src/history.js`, `app/map.js`).

### Amendment P4 (written before any run): S5 = S4 without sensors flagged "peak suspect"
Follow-up (`P3-FOLLOWUP.md`): sensor SSS-NJ-MID-001WL peaked 96 min before its five timed neighbours and 0.46 m below
them; the USGS report has no remark on it. A rule (peak more than 60 min before every timed sensor within 15 km and
more than 0.3 m below their median) flags 3 of 250 sensors; its limits were set after this sensor already looked
wrong, so it is not independent. `data/sensor-lift-v2.json` skips flagged sensors: only the two Keyport lifts change
(+0.67 m, edge 4.108 m; +0.695 m, edge 4.133 m). Builder variant S5.
Runs (2, about 1.2 h): NJ-1348--1857 S5, NJ-1348--1856 S5. Westport stays out until its edge problem is understood.
Forecast (ranges this time): NJ-1348--1857 all three marks wet, model 4.08 to 4.14 m, errors -0.07 to +0.20 m, site
median |miss| 0.05 to 0.20 m. NJ-1348--1856: 6162 reads 4.10 to 4.16 m (+0.14 to +0.20); the surge tops the 4.02 m
seawall by 0.11 m through a gap one or two cells wide, so 6160 and 6159 rise above their rain-pool levels (2.30 and
2.72 m) but stay at least 0.5 m under the surveyed 4.42 m.
Rule: S5 is the better sensor rule if the median |miss| over the 8 scorable Keyport marks is at least 1 in below S4's
at the same marks and both site forecasts hold. Either way this is one bay on the practice storm: the test that
counts is a second storm.

### Result, probe 4 (11 Dec 2026; `results/2026-12-11-16-17.json`, chart `results/probe4-keyport.png`)
Both runs finished (2,587 s and 2,441 s), rain identical to S4 (`rain-match.mjs`), no land-cover or download fault, no
river inflow carried. The bay site ran first; the creek site's daily rain list was fetched with one request.

| Site | Edge S4 / S5 (m) | Mark: surveyed, lidar ground; S4 to S5 model (m); S5 error (m) |
|---|---|---|
| NJ-1348--1857 | 3.929 / 4.108 | 6114: 4.145, 1.962; 3.930 to 4.112; -0.03. 6098: 3.932, 3.947; dry to 4.110; +0.18. 6113: 3.993, 3.887; dry to 4.110; +0.12 |
| NJ-1348--1856 | 3.851 / 4.133 | 6162: 3.962, 3.541; 3.850 to 4.135; +0.17. 6160: 4.420, 2.001; 2.302 to 2.660; -1.76. 6159: 4.420, 2.595; 2.724 to 2.724; -1.70. 6173 and 6116: 3.962, 4.342; dry in both |

- Creek forecast: HELD. All three wet, 4.110 to 4.112 m, median |miss| 0.12 m. Deep water stands level with the edge.
- Bay forecast: NOT MET as written. 6162 (4.135 m), the wall being topped (4.079 m over the 4.021 m low point, 14.5 h in)
  and 6160 (up 0.36 m, still 1.76 m short) came in as forecast. 6159 did not rise: it reads the same thin rain film in
  every variant, and the pool beside it reached only 2.67 m.
- Median |miss|, 8 marks: S4 0.297 m. S5 is 0.279 m with dry marks at lidar ground (amendment P3's convention; 0.7 in
  better, under the 1 in asked), or 0.172 m with the scorer's nearest-water level at 6173 and 6116 (4.9 in better).
  P4 did not say which. The verdict does not depend on it.
- Verdict by the rule: FAIL, because the bay forecast did not hold.
- Reading: the marks do not favour either lift. At the four marks surge reaches (6114, 6098, 6113, 6162) S4 reads about
  0.10 m low on average (nearest water where the mark is dry) and S5 about 0.11 m high; S5 is closer at 6114 only. The
  flagged sensor still looks cut short on its own record, but leaving it out is not shown to improve the model.
- 6160 and 6159 are not an edge-level problem of this size: 0.28 m more sea put 0.36 m more water at 6160, with 1.7 m
  still missing. Not tested: waves over the wall (not modelled), or a wall that was lower or open during the storm.

### Amendment P5 (11 Dec 2026, written before any run): river entries in a dated replay (`replayInflow`)
Fault found in probe 3 follow-up: the app starts a matched stream gauge on its 10-year design peak whatever the storm,
and the surge builder never set it, so every Sandy replay with a river entry carried a design flood (Saugatuck at
Westport: 141 m3/s in a storm with 7 mm of rain). New project input `replayInflow` (hidden select, off by default =
run unchanged; `src/inflow.js replayInflow`, `tests/run-surge-tests.mjs`): `recorded` puts each gauged entry on the
gauge's recorded 15-minute flows for the storm and leaves an entry with no record dry; `none` leaves all dry. It only
acts on a historic storm. Builder variants `A6` (= S1 + recorded) and `S6` (= S5 + recorded).
- Not yet run in the app. First check (one run, Westport S6, with the Keyport results in hand): the log line names
  recorded flows, `summary.json` inflow peaks are the gauge's (single-digit m3/s expected, not 141), and
  `benchmarks/compound/verify.mjs --want coast,surge` passes.
- Forecast, written now: at Westport the marks sit on tidal water, so removing the design flood changes the two
  surge-testing marks (5966, 5968) by less than 0.05 m. If they move more, the river was part of the +0.15 m overshoot.
- Every second-storm (Michael) build uses `recorded`.

### Amendment P6 (11 Dec 2026): a held water level is still water outside (`stageHead`)
Probe 3 left Westport's water 0.14 m above its edge level, with 3 m/s at the held edge. Cause reproduced on the CPU
solver in a made-up channel (`stage-head-sandbox.mjs`, answer fixed first: with still sea outside, no point inside can
stand above the held level). The held edge sets the ghost surface to the level and copies the inside velocity, so a
fast inflow carries the level PLUS its velocity head:

| Held level | Edge speed | Total head just inside (old / new) | Stagnation at the pier (old / new) |
|---|---|---|---|
| 0.5 m | 2.4 m/s | 0.78 / 0.50 m | 0.63 / 0.35 m |
| 1.0 m | 2.6 m/s | 1.35 / 1.00 m | 1.18 / 0.84 m |
| 2.0 m | 3.1 m/s | 2.49 / 2.00 m | 2.29 / 1.81 m |

Fix, off by default (run unchanged): solver option and hidden project input `stageHead`. Water entering across a held
edge at normal speed un has its ghost surface lowered by un²/2g (Bernoulli from rest), capped at a third of the depth.
In `src/solver-cpu.js` and `src/kernels.wgsl.js` (flags bit 4). A closed basin on a slow tide still reaches the edge
peak within 1 cm either way (3.008 off, 3.003 on, edge 3.000). CPU tests in `tests/run-surge-tests.mjs`.
- NOT yet run on the GPU: `npm run test:gpu` must pass on THE-COW first (the kernel edit is untested there).
- Builder variants `S7` (= S6 + stageHead) and `A7` (= A6 + stageHead).
- Forecast for a Westport S7 run, written now: the water at marks 5966 and 5968 stands within 0.03 m of the edge
  peak (3.118 m), down from 3.26 m, so their errors go from +0.15 to about 0.00 m (range -0.03 to +0.03). If the rise
  stays above 0.08 m, the velocity head is not the main cause. Keep rule: forecast holds at Westport and neither
  Keyport site's surge marks move by more than 0.03 m (their edges were slow, so nothing should change there).
- Limit: this treats the sea outside as still. Where a real current crosses the edge (a tidal river mouth in flood)
  the still-water level understates the head; note it per box.
