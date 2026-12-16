# Compound flooding fast loop: rain, tide or surge, and river together

*Written 10 Dec 2026, before any model run at these sites and before any measured depth was compared with a model.
Two-speed rule: small probes first, widen only on a signal, the exam once.*

Why: FloodSim can put rain, a tide or surge level, a river flow and the drains in one run (INTERFACE.md), and the
one-system sandbox shows the pieces act on each other correctly in a made-up scene (CASES.md, RESULTS.md). Nothing yet
says a real street that floods from rain on a high tide comes out right. Compound is where each single-source model
is weakest: the tide holds the drains shut while the rain falls.

## What is scored: the interaction, not only the total

Every site-episode is run three ways on the same build:

| Key | Run | What it is |
|---|---|---|
| **R** | rain only (`tCoast` off: no tide on the edges or outfalls) | the street-ponding answer |
| **T** | tide only (the day's level, no rain: `dtMode predicted`, `dtDate`, `dtSurge custom` = observed − predicted at high water, as tidal variant T1) | the tidal answer |
| **C** | both, as the app replays a historic storm (`hist` rain + `tCoast` observed level) | the compound answer |

Scores, as the pluvial and tidal loops: peak depth at the lowest cell within 5 m of the sensor against the sensor's
peak; wet means 2 in; median |miss| and wet/dry agreement.

Two extra lines only compound can give:
- **Does compound earn its keep?** C's median |miss| against the better of R and T at each site. If C is no closer
  than max(R, T), the interaction is not what these streets are missing.
- **Timing**: the hour of the model's peak against the sensor's (rain peak or high water?), within 1 h.

## Tier 1 (fast loop): NYC street sensors on rain-on-high-tide days

Data: FloodNet NYC (NYC Open Data `kb2e-tjy3`, `aq7i-eu5q`, the 9 Dec 2026 download; licence note as in
`benchmarks/pluvial/FASTLOOP.md`), NOAA CO-OPS 8518750 The Battery hourly heights (public domain,
`battery-8518750.json`), MRMS rain through FloodSim's historic replay.

By rule (`select.py`): a compound day has at least 8 tidally-influenced sensors and at least 10 inland sensors
flooding. The tidal loop takes days with at most 2 inland sensors wet; the pluvial loop scores inland sensors; this
loop scores tidal sensors on rain days. No sensor-day is scored by two loops. A date the pluvial loop gave a role
keeps it.

| Episode | Role | Tidal sensors wet / active | Inland sensors wet | Battery high water above MHHW |
|---|---|---|---|---|
| 29 Sep 2023 | DEV | 11 / 25 | 12 | +0.60 m |
| 14 Jul 2025 | TEST | 10 / 40 | 10 | +0.21 m |
| 31 Jul 2025 | SEALED | 9 / 40 | 22 | +0.07 m |
| 30 Oct 2025 | DEV (pluvial's) | 24 / 41 | 102 | +0.79 m |
| 20 May 2026 | TEST (pluvial's) | 14 / 53 | 80 | −0.02 m |
| 5–6 Jul 2026 | DEV | 15 / 58 | 24 | +0.19 m |
| 18 Jul 2026 | SEALED (pluvial's) | 13 / 58 | 64 | +0.18 m |
| 3 Aug 2026 | TEST | 15 / 58 | 19 | +0.13 m |
| 7 Aug 2026 | SEALED | 12 / 58 | 16 | +0.14 m |
| 20 Aug 2026 | DEV (pluvial's) | 19 / 58 | 77 | −0.01 m |
| 23 Aug 2026 | TEST (pluvial's) | 10 / 58 | 54 | +0.04 m |
| 27 Aug 2026 | DEV | 10 / 58 | 10 | +0.16 m |
| 26–27 Sep 2026 | TEST | 31 / 58 | 22 | +0.97 m |
| 12 Nov 2026 | SEALED | 17 / 57 | 42 | +0.39 m |

Disclosure: the counts above (all roles), the DEV episodes' median peaks, and the DEV sites' peaks on the two DEV
episodes used (`sites.json`) were seen when this was written. No TEST or SEALED depth has been read. The Battery level
is the day's highest; whether high water and the rain coincided hour by hour is checked per episode before its run
(an episode whose rain fell at low water is still scored, and labelled).

**DEV set**: 7 tidal sensors (seed 31; none a tidal-loop DEV site, none within 600 m of another) on the first two
DEV episodes that are not the pluvial loop's: 29 Sep 2023 and 5–6 Jul 2026. 14 site-episodes; 4 are wet by the 2 in rule (6 with any water).
Three in Queens (Jamaica Bay side), three on Staten Island, one in the Bronx. Boxes of about 600 m at 1 m (2 m solver),
widened to the shore where the box does not touch tidal water. The two pluvial-shared DEV days and 27 Aug 2026 are
kept for widening.

### Pass rule (one line)

A variant is KEPT if the median |miss| of **C** over the 14 site-episodes falls by at least 1 in against the current
model and wet/dry agreement does not fall; ready for its TEST exam at median |miss| of 6 in or less and wet/dry right
at 75 % or more.

### Variants to try first (existing switches unless marked)

| Key | Switch | Why |
|---|---|---|
| C | as above | the app today |
| CL | C + `localTail` (new, this branch) | outfalls feel the water where they discharge; backflow taken from there (sandbox K8–K11) |
| CN | C with drainage none | the no-drain ceiling: if C is already near CN the drains are tide-locked in the model |
| CG | C + `csoGates` on / off (whichever the site is not) | tide gates decide whether the bay comes up the pipes |
| CE | C with the box drawn to the shore so pipes end in the bay, not off-site | pipes that leave the box never feel the tide (INTERFACE.md, gap 7) |
| + the street-ponding thread's kept pipe-capacity variant (`designAri`), and the tidal thread's kept variant, as they land | | one system: a kept fix from a sibling is rerun here before it is called kept |

**Order**: a 3-site probe on 29 Sep 2023 first (the 3 wet DEV sites; R, T, C, CL: 12 short runs), widen only on a
signal. Builds need THE-COW or AWS (3DEP and MRMS are not reachable from the cloud sessions). GPU through
`wait_for_gpu.sh`, behind the flood queue.

## Tier 2 (widening, then the exam): hurricanes with surveyed high-water marks

NYC is one city with one kind of coast, so a kept variant is next scored where surge and extreme rain met, on USGS
STN high-water marks (US government work), NOAA CO-OPS levels and MRMS or gauge rain.

| Role | Event | Why it is compound | Status |
|---|---|---|---|
| DEV | Matthew 2016, Georgia and South Carolina coast | record tide at Fort Pulaski with heavy rain on the same night | to confirm from STN counts |
| DEV | Irma 2017, northeast Florida (St Johns River) | surge, rain and river together in Jacksonville | to confirm |
| DEV | Harvey 2017, Galveston Bay shore | extreme rain against a raised bay | to confirm |
| **TEST (the exam)** | **Florence 2018, New Bern and Wilmington NC** | surge up the Neuse, then record rain and river flooding | Kyle's plan P6 |
| SEALED | Ian 2022, northeast and central Florida | rain and surge on the Atlantic side | to confirm |

Sandy 2012 and Ida 2021 in Louisiana belong to the storm-surge loop (`benchmarks/surge`) and are not used here.
Boxes are picked by rule once the STN counts by event are in (`benchmarks/surge/data/stn-events.json`, counts only):
clusters of at least 3 marks with a height above ground, where the nearest CO-OPS gauge peaked at least 0.5 m over
MHHW **and** the storm's rain was at least 100 mm; 8 boxes per event, seed 31, half with ground below the peak tide
level and half above it. No mark elevation is read to pick a box.

Pass rule (one line, as the audit's P4): median |miss| 1 ft or less, bias within ±8 in, wet/dry right at 75 %; and
C closer than the better of R and T at sites the tide could reach.

A river gauge inside a box is a bonus check, not a gate: the river block is the river thread's, and its level error
(about 1.5 ft at DEV gauges today) carries straight into any box on a floodplain.

## What this loop does not test

Wind setup and waves inside the box (none in FloodSim), levee or dune breaches, groundwater coming up, and joint
probability (the copula in `src/compound.js` gives design pairs; it is a statistics question with its own check
against the station records, after the hydraulics pass).

## Amendments

**A1, 10 Dec 2026** (before any build or run; nothing scored; from the sibling threads' first replies):
- **Tide-only run T**: the tidal loop withdrew its T1 recipe (a design tide cannot run rain-free: the constant storm
  has a 5 mm/h floor). T here becomes the dated replay with the observed tide and the rain switched off, if the
  street-ponding builder can pass a zero-rain setting; otherwise T is dropped and the tide's share is read as C − R.
- **Score**: the app's own point score, as `benchmarks/pluvial` amendment A1 (highest wet pixel within 3 m not on
  higher ground, minus ground at the sensor), so all three sensor loops read one number. Builder and scorer are the
  street-ponding thread's `benchmarks/pluvial/build.mjs` and `score.mjs` (`--sites benchmarks/compound/sites.json`).
- **Sites**: the tidal loop's triage found 9 of the sensors FloodNet flags as tidal show no link to harbor level. The
  DEV sites here are re-picked by the same seed from the tide-driven sensors only, once that list
  (`benchmarks/tidal/triage/onset.csv`) is merged, and before any build. Sensors may be shared with the tidal loop:
  it reads them on dry days, this loop on rain days. The tidal thread read tidal-sensor peaks on 26 Sep 2026 in a
  data-only dry run before it knew that day was TEST here (no model compared); logged as a disclosure, role unchanged.
- **Hurricane tier counts** (surge thread, counts only, `benchmarks/surge/data/stn-events.json`): coastal STN marks
  Matthew 565, Harvey (Texas) 331, Ian (Florida) 286, Irma 208, Florence 83. Florence stays the exam; 83 marks is
  enough for 8 boxes but not for a second look, so nothing at Florence is read before the exam.
- **Blocker for every new box**: THE-COW cannot build new areas at the moment (the OpenStreetMap Overpass server has
  blocked its address and the mirrors are down; the tidal thread has asked Kyle). No compound build until that clears
  or builds move to AWS.

## Amendment A2 (10 Dec 2026, before any real run): Bayesian optimization paired with the compressor

Kyle (9 Dec 7:59 PM ET): "Make sure that our coordinator is aware of the bayesian optimization results and using those
with the compressor or adding them to it so we can uncover the missing pieces."

Every compound fast loop follows this order. Nothing here changes a pass rule.

1. **Tune 1-2 knobs with `benchmarks/cycles/bo/bo.py suggest`** (FloodSim PR 56), not a grid. Scores are the DEV
   median |miss|. Budget 8 runs per knob set. On/off switches (`localTail`) are not tuned: run both sides.
2. **Residuals at the best setting go through the compressor** (gridzip-lab physlib, terms `FLOOD_COMPOUND`, with the
   null test). Commit the terms and report what it names with a chart.
3. **Each named term becomes a new off-by-default switch** that the next BO round tunes.
Helper for steps 1-2: gridzip-lab `physlib/bo_loop.py` (PR 52, `physics/BO-LOOP.md`): `python -m physlib.bo_loop suggest
tried.json` across GPU runs then `compress_at_best`; `tune_then_compress` for CPU sandbox work.

4. Tuning reads DEV only. TEST and SEALED are scored once, at the pinned setting, and those are the results we quote.

## Amendment A3 (10 Dec 2026, before any real run): variants of a site share one build

The sea-level thread compared two South Street runs built on different days: a rebuild from fresh open data moved SWMM
inverts by up to 0.4 m and depths by a mean 0.016 m (both signs) with no physics change. So R, T, C and CL at a site
are run from ONE built project (batch variants), never from separate builds. Their check also confirms the open gap in
`INTERFACE.md`: a design tide never reaches off-site outfalls (written NORMAL, no stage), with or without `localTail`.

## Amendment A4 (10 Dec 2026, before any real run): probe sites picked for the problem

Kyle (10 Dec 9:06 AM ET): test in places specific to the issue being fixed. The issue is drains meeting tide water
while it rains. So the first probe uses the tidal thread's three boxes (`benchmarks/tidal/boxes.json`), which reach
open tidal water and hold tide-driven sensors, on DEV day 2023-09-29 (only DEV-day peaks were read to choose):

| box | why it fits | sensors wet that day (peak, in) |
|---|---|---|
| hamilton | five tide-driven sensors on streets at the tide's level | 161st Ave 6.7, 102nd St 2.7, 1st St 8.5, Davenport Ct 15.4, Russell St 8.1 |
| beach84 | pocket behind a crest that floods only up a drain | Beach 84 St 16.7 |
| cityisland | island shore, rain sensor beside a tide-driven one | Ditmars St (1) 9.9 |

This replaces the seed-31 sites for the probe (they were inland of any tide path). Variants per box, all from ONE
build: R (rain only), T (tide only), C (both), CL (C + `localTail`), and CS (C + `shoreOutfalls` + `localTail`) once
the tidal thread keeps `shoreOutfalls`. 15 runs at about 8 minutes plus three builds: about 3 hours of GPU.
Order before this runs: research and terms (gridzip-lab Protocol 42, done), sandbox (K1-K12, done), then this probe.

## Amendment A5 (10 Dec 2026, before the probe): baseline only, and how the three variants are made

The tidal thread's `shoreOutfalls` rerun (TSH3) was not kept (SWMM books −4 to −13 %, nodes over the rim as the ramp
ends). Without it a coastal New York box has no outfall inside the area, so `localTail` changes nothing there: CL and
CS are dropped from this probe. It runs R, T and C only: 9 runs, as a baseline of today's model on a rain-plus-tide
day and the first real compound residuals.

- All nine projects are built with `downspout=100` (the shared New York drain baseline, set before any build).
- Tools: `probe.sh` (build, wait for the GPU, run, verify, score), `probe-run.mjs`, `probe_score.py`. Projects come
  from the tidal builder (`benchmarks/tidal/build.mjs`, this branch now includes branch fu9288): C = the dated replay
  as it is; R = `tCoast` off; T = new input `histDry` (rain off, off by default).
- A3 says one build per site. The replay date and these inputs cannot be batch variants, so each variant is its own
  project, built minutes apart from the same cached open data. The scorer stores each run's inputs; if the three
  networks differ (node count, outfall cells), the box is rerun before it is read.
- Pass rule (one line, before scoring): C's median |miss| at the sensors is at least 1 in lower than the better of R
  and T, with wet/dry no worse. Read at the point and within 5 m (the tidal thread's A2 read rule); the point read
  decides.
- Reading: the highest FloodNet peak among floods starting on the local date; 0 for an installed sensor with none.

## Amendment A6 (11 Dec 2026, before the probe ran): river inflow check, and a disclosure

- **No river in the probe boxes.** The surge thread found that the app adds a design-flood river inflow on its own where
  a mapped stream enters a box (the Saugatuck got a 10-year flood in a storm with 7 mm of rain). Every probe run is now
  also checked with `verify.mjs --want noRiver` when it is scored (the summary records `inflow`); a run with a river
  entry is reported and not scored as a compound baseline.
- **Disclosure (surge thread, 11 Dec 01:48Z).** Two of its test calls to the USGS high-water-mark service ignored the
  storm filter and returned the whole table (39,811 rows) into a script's memory on THE-COW, including Florence,
  Matthew, Irma, Harvey and Ian. Only the row count and field names were printed; no elevation was printed, saved or
  read. This thread treats the five storms as still unread: roles unchanged.

## Result, probe 1 (11 Dec 2026): Hamilton Beach only, pass rule not met

See PROBE-1-RESULT.md. C median miss 4.62 in against R 3.78 and T 6.30; C equals max(R, T) at every sensor; the
tide-only run lost 303,567 m³ through free off-site outlets below the tide. Runs take 27 to 68 min, so later probes are
one box at a time. Next variant, sandbox first: off-site outlets below the edge level take that level.

## Amendment A7 (11 Dec 2026, before the runs): shore outlets at Hamilton Beach (variants CS, TS)

Probe 1 showed the tide and the rain leaving through free off-site outlets below the tide. The tidal thread's
`shoreOutfalls` input (on main since PR 57, with its hot start and shut-gate rule from PR 61) ends those pipes in the
same water behind a flap gate. Sandbox K14 shows the gate holding. Two runs at Hamilton Beach, 29 Sep 2023, same
settings as C and T plus `shoreOutfalls`: **CS** (rain and tide) and **TS** (tide only). New builds from the same
cached data (the switch changes the drainage tree, so the one-build rule cannot hold; expect about 0.02 m of noise).

Pass rule, one line: CS's median miss at the sensor is at least 1 in below C's 4.62 in with wet/dry no worse than 67 %,
AND TS loses under 5 % of T's 303,567 m³ through the drains. Also read: is CS deeper than both single runs R and T (do rain
and tide add), SWMM continuity, and the free off-site outlets left below the tide (`coupling.offsite`).
`probe.sh` takes the variants in `VARIANTS`; `probe_score.py --tags R,T,C,CS,TS`.

**Forecast for A7, written before the runs (11 Dec, from the tidal thread's 15 Nov 2024 Hamilton run with the switch):**
CS does not move the sensor depths by 1 in, so the first half of the rule fails (no street node near Davenport Ct or
1st St lies within 30 m of the water mask; the pipe paths end at gated off-site outlets); TS cuts the drain-away by
over 95 % (theirs went from 140,731 to 3,314 m³). If that holds, the missing compounding at the sensors is not the
drains, and the next lead is the tide's own path over the ground (edge level 0.1 to 0.2 m low at The Battery; the
tidal thread's bay gauge). Scored with the point read and the tidal thread's A5 read side by side.

## Amendment A8 (11 Dec 2026): A7's two runs held before any run; inputs first

Kyle asked the tidal thread to fix inputs before more runs on these sensors, and the repo's residual rule says inputs
before physics. CS and TS were taken out of the GPU queue before either ran: the tidal thread's own run with the
switch already answers them (drain-away 140,731 to 3,314 m³, sensor depths unchanged). A7's rule and forecast stand
for a later run. Next is a CPU inputs check for Hamilton Beach on 29 Sep 2023: rain total and timing by source (the
runs used 157 mm from the site hourly record), the edge tide against the bay gauges, and the observed water level
(ground + depth) at each sensor against both.

## Result, inputs check (11 Dec 2026, CPU only): the tide and the rain were both low

Hamilton Beach, 29 Sep 2023, no model run. Numbers on THE-COW in `sparc-scratch\compound-probe\inputs-2023-09-29.json`.

- **Tide.** The runs used The Battery (8518750): 1.30 m NAVD88 at the storm tide. USGS Rockaway Inlet (01311875)
  crested at 1.40 m and Inwood (01311850) at 1.50 m. Russell St 1 reported all three days without a gap over 3.2
  minutes; its four tide peaks (1.37, 1.42, 1.39, 1.38 m, model ground + depth) stay within 0.03 m of Rockaway Inlet and
  0.08 to 0.12 m above The Battery, on tides with and without rain.
- **Rain.** The runs used 157 mm. JFK (6.1 km) measured 226 mm, a volunteer gauge 1.3 km away at most 200 mm,
  radar without gauge correction 124 mm, LaGuardia 124 mm, Central Park 149 mm.
- **Observations.** 102nd St/160th Ave flooded on the tides either side of the storm (2.7 in at 00:16 UTC 29 Sep, 3.1 in
  at 13:44 UTC 30 Sep) and logged nothing at the higher storm tide: scored at 3.1 in over the run's window. Russell St 2
  logged no flood on any of the three days; the city lists its ground 30.9 in above the local low point against 6.1 in
  for Russell St 1, while the model has it at 1.16 m. Left out of scoring until its ground is checked.
- **Rescore of the existing runs, five sensors:** R 4.92 in, 2 of 5; T 6.69 in, 1 of 5; C 4.33 in, 3 of 5. With
  Russell St 2 counted dry (six sensors) R leads (3.78 against 4.62 in), so the ranking rests on one sensor.

## Amendment A9 (11 Dec 2026, before the run): the bay gauge on the edge (variant CI)

One run from the build of C: `tideSite=01311875` (Rockaway Inlet), everything else as C. Rockaway Inlet rather than
Inwood because Russell St 1 follows it within 0.03 m on four tides; Inwood ran 0.03 to 0.08 m above that sensor.
Rain is not changed in this run (one input at a time).

- **Pass rule:** over the five sensors above, CI's point median miss is at least 1 in below C's 4.33 in and wet/dry is
  at least 4 of 5. `verify.mjs --want rain,coast,drains,noRiver`; the summary must name USGS 01311875.
- **Forecast, written before the run** (still water at 1.40 m where the ground is lower, C's depth elsewhere):
  161st Ave 2.8 in (measured 6.7), Russell St 1 7.5 (8.1), 1st St 3.5 (8.5), Davenport Ct 1 17.3 (15.4), 102nd St 5.5
  (3.1). Median miss 2.4 in (range 2.0 to 3.5), wet/dry 5 of 5. The cap is the still-water level: 1st St cannot gain
  from the tide (its ground is the tide level), so its 5 in shortfall is left for the rain input.
- If it passes, the next single change is the rain (JFK total against the 157 mm used), with its own forecast.
- Added 11 Dec, before CI ran: gauge-corrected radar for the box arrived and gives 165 mm (189 mm at JFK against
  JFK's own 226 mm; 174 mm at the Howard Beach gauge against at most 200 mm). So the 157 mm used is close or modestly
  low, not 44 % low. A rain change would use the corrected radar (165 mm; about 197 mm if it is as low here as at
  JFK), with JFK's total only as an upper case. The earlier bullet "Rain" above is corrected by this.

## Amendment A10 (11 Dec 2026, before CI is scored): the "both must beat the better single run" rule is withdrawn

Reason, seen before this amendment: at Hamilton Beach C equalled max(R, T) at all six sensors within 0.04 in, and
the old rule (C at least 1 in better than the best of R and T) scored that as a failure. Where rain water and tide
water do not share a volume or a blocked drain, max(R, T) is the right answer, so the rule punished correct behaviour.
An outside review Kyle passed on (11 Dec) made the same point. A9's rule for CI is unchanged: it compares CI with C
against the sensors, not with a single-forcing run.

From here a compound site is read in this order:

1. **Inputs.** Edge level against a gauge on the same water body, rain against the nearest gauges, sensor ground
   against lidar and the city's listed height. A site with an open input fault gets no physics verdict.
2. **Components.** Tide-only must pass on dry tides at the same sensors (the tidal thread's test), and rain-only inland
   (the ponding thread's), before the both-run is judged there.
3. **Coupled.** The both-run is scored on absolute miss and wet/dry against the sensors (exam-ready at 6 in and 75 %).
   The interaction `I = C − max(R, T)` is reported per sensor beside the sign the local hydraulics give: positive only
   where a drain is tide-blocked or one low spot takes both (sandbox cases K5, K6, K9 against K2 show the size), zero elsewhere.
   A nonzero I where zero is expected, or the reverse, is a finding.
4. **Held-out.** No verdict from one site; TEST days only after at least three boxes read clean through 1 to 3.

## Result, CI (11 Dec 2026): pass under A9

FloodSim main at the device's checkout, project `TIDE-hamilton-2023-09-29-CI`, C's settings (downspout 100 kept) and
C's pipe network file unchanged except the end time; edge gauge USGS 01311875, peak 1.40 m at 12:24 UTC 29 Sep.
37 minutes on the GPU. `verify.mjs --want rain,coast,drains,noRiver` ok. Numbers as reported by the device session
(`sparc-scratch\compound-probe\ci-report.json`, `probe3-score-20261211T2007Z.json`), not re-read by me.

| Sensor | Measured, in | C | CI | Forecast |
|---|---|---|---|---|
| 161st Ave/99th St | 6.7 | 0.2 | 3.2 | 2.8 |
| Russell St 1 | 8.1 | 3.7 | 7.7 | 7.5 |
| 1st St/104th St | 8.5 | 3.5 | 3.5 | 3.5 |
| Davenport Ct 1 | 15.4 | 17.3 | 17.3 | 17.3 |
| 102nd St/160th Ave | 3.1 | 1.3 | 1.3 | 5.5 |

- **Median miss 4.33 → 1.89 in** (forecast 2.4, range 2.0 to 3.5); **wet/dry 3 → 4 of 5** (forecast 5); bias −3.2 → −1.8 in.
  Same with 102nd St at 2.7 in. Russell St 2 (not scored) 5.9 → 9.9 in.
- **Forecast miss:** 102nd St (ground 1.26 m) did not gain although the edge stood at 1.40 m: the still-water cap
  assumed a connection the model does not have. Lead, CPU first: the path between the edge and that street.
- 161st Ave's measured level (1.50 m) matches Inwood, not Rockaway Inlet (CI level there 1.41 m): the gauge choice
  between the two is open; the tidal thread reads Inwood as the bay level.
- SWMM continuity −0.021 %, surface −0.0015 %. All 19 off-site outlets free, lowest invert −7.49 m: 312,554 m³ out,
  none back (`outletsAboveTide` would fail; not wanted in this run).
- CI covers 30 model hours against C's 51 (the replay end follows the edge gauge's highest point), so drain totals
  do not compare, and 102nd St's 30 Sep tide is outside CI's window.
- Kept as an input finding, not a switch default: `tideSite` stays off by default; which gauge serves which water
  body is the tidal thread's call.

## Amendment A11 (16 Dec 2026, before any further real-drain run): city drains must be shown present

Found while EXP-2026-518 was held (THE-COW, build only): a control build in a new worktree (cold server cache) lost the
NYC utility fetch without an error line beyond the build log's warning, fell back to synthetic inlets ("Utility inlets
unavailable, synthetic placement"), and gave 263 nodes / 233 pipes / 0 city outfalls instead of the CR network's
384 / 349 / 1. A rebuild with a warm cache matched CR bit for bit, so the code is not at fault; the silent fallback is.
From now on, for every compound or tidal run that is meant to use city drains: (1) `verify.mjs --want cityDrains` must
pass (it reads `utilityData` in summary.json: city inlets > 0); (2) a new worktree gets one warm-up build first, and the
variant's utility inlet and outfall hashes must equal the base build's (A3, one build per site); (3) a build script that
dumps a network must stop when the utility data is empty. Nothing already scored changes: EXP-506, TR2 (EXP-304) and
EXP-516/517 were all built with the city data (472 basins, 12 outfalls at edgemere; Hamilton per EXP-506's build check).
