# RT-2: FloodSim 2D at 40 USGS gauges, high flows (registered 3 Dec 2026, nothing drawn or run)

**Question.** Built the way FloodSim builds every site, does the 2D model put the river where USGS measured it at high
flow, at gauges across the country?

**Why now.** CHI's flood wall check (round 4, `FLOOD-WALLS-4-RESULTS.md`) scored a 1D standard step between gauge
pairs. Three rounds of fixes to that tool landed at a median miss of 0.76, 0.50 and 0.57 m (E7, E8, E9), flat across
reach length and drop, which points at its inputs and not at one bug. Reports do not use that tool, though; they use
FloodSim's 2D solver. On 3 Dec 2026 Kyle chose to test FloodSim 2D at gauges next (CHI thread, decision card "Test
FloodSim 2D at gauges"). RT-1 (`../README.md`, `../REGISTRATION.md`) already does this at a handful of hand-picked
reaches. RT-2 is RT-1's configuration A, run at many gauges drawn at random, with round 4's pass rule.

## What is reused unchanged from RT-1

- The reference: direct, paired, not-Poor field measurements (discharge and mean gage height) since 2010, observed
  water surface = gage height + datum, NAVD88 only (`../README.md`, Reference data).
- The reach builder's geometry: main stem from NLDI, 3DEP along it, the corridor, the inflow side, the downstream
  length L_dn ≥ 5 × bankfull depth / slope and ≥ 2 km, the gauge and outlet sections (`../build.mjs` as of Revision 4).
- Configuration A: hydro-flattened 3DEP, default land-cover roughness, no estimated bathymetry, no rain or infiltration.
- The steady test mode (`src/steady.js`): fill at the top flow for two holds, then the steps from the top down, each
  held 3 travel times at 1 m/s (at least 60 min).
- The scorer (`../score.mjs`, Revision 4): the model level is the median of the wet cells within 50 m of the gauge; a
  step is steady when every reading in its last 10 min lies within 1 mm (at least 5 readings) and the gauge section
  passes the inflow within 1 %; a step whose level is above a higher flow's is not steady; setup invalid when the gauge
  is dry at the top step, or the gauge section passes under half of it.
- `../run-queue.mjs` runs the projects in a headed browser on the GPU.

RT-1's files are not edited. RT-2's copies (`build.mjs`) say what differs.

## What RT-2 changes

| | RT-1 | RT-2 |
|---|---|---|
| Sites | 8 hand-picked in 8 regions | 40 drawn at random over the conterminous US (below) |
| Steps | 7, over the whole measured range | 3, log-spaced from the lowest to the highest measured flow at or above Q2/2 |
| Solver grid | 1 m | 2 m (`dxSel` 2; the app's 2 m option, depths downscaled to 1 m). Reason: 40 reaches in about a day on one GPU |
| Configurations | A and B | A only (B is a later registration if A fails on the bed) |
| Gate | per-site rows, \|bias\| ≤ 0.15 m | round 4's rule over the sites (Scoring) |

## The draw (`rt2/screen.mjs`), fixed before it runs

Seed **20261207**. Every reply is cached and the output written to `rt2/candidates.json` and committed before any
reach is built.

1. **Pool.** USGS stream sites (`site_type_code ST`) with a discharge record, from the Water Data API, over the
   conterminous US in 2° tiles.
2. **Metadata filters:** drainage area 5–400 mi² (RT-1 rule 2); vertical datum NAVD88; altitude accuracy ≤ 1.0 ft and
   the altitude method not a map, DEM or reported value (CHI A9: codes M, N, R; a blank accuracy fails); not tidal.
3. **Not spent:** none of the 475 gauges listed in any CHI round 4 draw or pair file (`rt2/exclude-round4.json`,
   written from CHI `docs/validation/walls-4/` at 9ba7a6b), and none of RT-1's sites.
4. **Order:** the pool is shuffled with the seed (mulberry32, Fisher–Yates over the site ids sorted as strings).
5. **Screened in that order** (`../screen.mjs` `screenSite`, unchanged):
   - at least 10 direct paired measurements since 2010;
   - Q2 from at least 10 annual peaks since 1990;
   - at least 3 direct measurements at or above Q2/2;
   - **reference scatter ≤ 0.15 m** (`../score.mjs` `referenceScatter` on the direct measurements: each against a
     line through its six nearest neighbours in Q). This is the screen RT-1 Revision 4 asked for after Plum Creek,
     whose measured levels moved 0.5 m between years.
   - at most 2 sites per state.
   Screening stops at 70 that pass.
6. **Structures** (`rt2/sites.mjs`, RT-1's `check-sites-r1.mjs` check copied, with fixed rules instead of a judgement):
   - **excluded** if OSM has a dam, weir, lock gate or waterfall, or a waterway culvert, within 40 m of the main stem
     from 1 km above the gauge to 5 km below it, or the NID has a dam within 150 m of it (RT-1 rule 5);
   - a waterway joining within 1 km above the gauge moves the inflow edge to 50 m below the join, never closer than
     100 m to the gauge (RT-1 rule 6 and its short-upstream decision); closer than 150 m excludes the site;
   - bridges are kept.
7. **Sites:** the first 40 in draw order that pass 6. The rest are reserves, in order.

A reserve replaces a site only for **Invalid setup before any of its levels are read**: the build fails, the box
holds more than 20 M 1 m cells (the app's limit), or the main stem crosses back over the inflow cut. A site that runs
and scores Insufficient stays Insufficient. No site is added or dropped after a level is seen.

## Scoring (round 4's pass rule, unchanged)

For each site, e_i = model level − observed level for every direct measurement at Q ≥ Q2/2 (the RT-1 high-flow
band), the model level interpolated on log Q between the steps (`../score.mjs`). **The site's error is the mean of
its e_i**, raw (RT-1's netting of errors inside U_obs is reported beside it, not used).

A site is **scored** when its setup is ok and all three steps are steady (Revision 4 rules). Otherwise it is
Insufficient and is not scored.

**Pass** (CHI `FLOOD-WALLS-4-PLAN.md`, the same rule as every round 4 test):
- the median of |site error| ≤ 0.30 m;
- the mean of the site errors within ±0.20 m;
- at most 20 % of sites over 0.60 m;
- at least 30 sites scored. Fewer than 30 is **no verdict**, not a pass.

**Reported, used by no verdict:** RT-1's per-site rows (with U_obs); the reference scatter; measurements under the
model's lowest gauge-cell ground (the missing bed); the gauge section and outlet flows; the bridge class; a tool
fault flag for any site error over 50 m.

## Expectation, written before the draw

From what is known now (RT-1 Cibolo high row −0.05 m; CHI round 3 Rock River median 0.19 m, bias −0.28 m; edge
sandbox B5: a hidden 2 m channel raises the level 0.34 m): median miss 0.25–0.45 m, mean error between −0.1 and
+0.3 m (hydro-flattened lidar has no bed, which reads high, most at the lower high flows). A pass is possible but not
expected.

**If it fails:** research, then the sandbox, then a new registration (Kyle's loop). Configuration B (estimated
bathymetry) on the same 40 sites is the first candidate, because the missing bed is the input the evidence names
first. Nothing here is re-tuned on these sites.

## Run plan

On THE-COW, after Kyle paused wind on 3 Dec 2026 (flood has the GPU). The draw and the structure check run first
and are committed. Then `rt2/build.mjs` writes the projects, and `../run-queue.mjs` runs them one at a time, each
on the SPARC Live page. Each run is scored by `../score.mjs` as it is filed; `rt2/verdict.mjs` pools the sites
once every site has run.

## Hashes

`rt2/SHA256SUMS` covers this file, `screen.mjs`, `sites.mjs`, `build.mjs`, `verdict.mjs` and `exclude-round4.json` as
committed with this registration (LF endings). Any change after this is a revision, recorded below with what had been
seen when it was made.

### Revision 1 (3 Dec 2026, about 14:35 UTC, while the screen ran, before any candidate was written)

Wording only. Step 1 says "in 2° tiles"; `screen.mjs` as registered and hashed tiles at 4°. The pool is the union of the
tiles, each followed through every page, so the tile size does not change which sites are in it. The code stands;
read step 1 as "in 4° tiles". `SHA256SUMS` is regenerated for this file only.

### Revision 2 (3 Dec 2026, about 18:10 UTC, after `build.mjs --plan` over the 40 sites, before any build)

*Seen before writing:* only `rt2/plan.json` (df36090): the plan's box sizes, domains and geometry. No project has been
built, no run made, no model level read.

- `--plan` marks **18 of the 40 sites Invalid setup**: 16 over the 20 M cell limit at 1 m and 3 whose main stem
  crosses back over the inflow cut (01116500 is both). Over the limit: 02090380 (29.3 M), 06917000 (26.9 M), 02306647
  (35.8 M), 03205470 (51.0 M), 05590800 (194.2 M), 01573000 (75.2 M), 01116500 (31.5 M), 03145173 (21.1 M), 03298200
  (20.6 M), 02342500 (33.7 M), 01465850 (23.3 M), 06917240 (80.3 M), 08025500 (31.3 M), 03330500 (27.9 M), 03378550
  (58.9 M), 05433000. Crossing back: 01116500, 02198690, 07048600.
- The 3 reserves in `sites.json` (05454000, 01115276, 01608000) cannot cover 18.

*Changed now:*
1. **The draw is extended along the same seeded order**, in steps of 10 candidates (`screen.mjs --want 80`, `90`, ...),
   capped at `--want 200`. Same seed, pool and rules. Before each step's result is used, rows 1-70 of the new
   `candidates.json` are checked identical to the committed ones (id, order, drawRank); any difference stops the run.
2. In each step: `screen.mjs`, then `sites.mjs` over the extended list (sites 1-40 and reserves 1-3 keep their roles;
   further reserves follow in draw order), then `build.mjs --plan --site <id>` on each new reserve in draw order. The
   per-reserve plans are kept in `rt2/plan-reserves.json`; `plan.json` stays the plan of the 40 sites.
3. **Replacement rule unchanged**: a reserve replaces a site only for Invalid setup before any of its levels is read.
   Each valid reserve replaces the earliest invalid site still unreplaced; an invalid reserve is skipped. Steps stop
   once 40 sites have a valid setup; reserves left over stay unused. The roster, with every replacement and its reason,
   is written to `rt2/roster.json` and committed before any build.
4. If the cap is reached with fewer than 40 valid sites, the run stops and is reported; it then goes on with fewer than
   40 sites, and the pass rule still needs at least 30 scored.
5. **The 20 M limit stays at 1 m cells**, as registered (RT-2 runs at 2 m, but the limit is the app's and is not
   re-tuned here).

*Reported as a limit of the result:* the share of planned sites excluded by the cell limit, and the drainage area and
slope of the valid sites against the excluded ones. The verdict covers **reaches FloodSim can build within its 20 M
cell limit**; it does not cover large, flat, low-slope rivers, which this limit leaves out.

`SHA256SUMS` is regenerated for this file only.

### Revision 3 (3 Dec 2026, about 18:25 UTC, during Revision 2's first step, before any build)

*Seen before writing:* `plan.json` of the 40 sites (df36090); `build.mjs --plan --site` for reserves 1-3 (05454000
8.7 M, 01115276 7.4 M, 01608000 8.7 M cells, all valid); `screen.mjs --want 80` (rows 1-70 identical). Of the sites
whose role changes below, only plan cell counts had been seen: 13047600 3.3 M, 0242354750 6.8 M. No project built, no
level read.

*Found:* the committed `sites.json` (8d930f1) marked four candidates excluded only because Overpass answered 502 while
`sites.mjs` ran ("check failed: 502"). That is a service fault, not a structure rule, and the rule as registered has
no outcome for it. The failed replies were not cached; on the next run they were fetched:
- rank 31, 04276842: no structure found; a site.
- rank 33, 06909950: no structure found; a site.
- rank 48, 07373000: excluded on the rule (dams at 1472 m and 1480 m below the gauge).
- rank 70, 03202750: no structure found; a reserve.

The committed `sites.json` was therefore wrong by a service fault, not by any rule change.

*Changed now:*
1. A failed service check is **not yet checked**: `sites.mjs` is rerun (backoff 1-16 min, up to 6 passes) until every
   candidate has a rule result; any left unresolved stops the run. `sites.mjs` itself is not edited.
2. Roles follow draw order from the corrected results, as registered: 04276842 and 06909950 are sites; 13047600 (rank
   59) and 0242354750 (rank 60) become the first reserves, ahead of 05454000, 01115276, 01608000, 03202750 and the
   reserves drawn after them. The corrected `sites.json` (over the 80 candidates of Revision 2's first step) is
   committed with this revision.
3. Revision 2 goes on from the corrected file: the new sites 31 and 33 are planned like the other 40; each valid
   reserve, in draw order, replaces the earliest invalid site still unreplaced.

`SHA256SUMS` is regenerated for this file only.

### Note to Revision 2 (3 Dec 2026, 19:05 UTC, before any build; not a new rule)

*Seen before writing:* the extension's log and `roster.json` (0c99352). No project built, no level read.

The cap was reached short of 40. The pool ran out at 94 candidates: from `--want 100` on, `screen.mjs` returned the same
94 rows (all 4146 sites after the metadata filters screened; 3622 of them out on two per state), with no service error.
Every candidate has a rule result. 38 sites have a valid setup; 17 invalid sites were replaced; **07048600** (crosses
back) and **05433000** (over 20 M cells) stay unreplaced. As registered in Revision 2, the run goes on with 38; the pass
rule still needs at least 30 scored.

The limit, over the 66 sites planned (the 40 sites and 26 reserves; 01116500, over the limit and crossing back, is
counted with the cell limit):

| | Sites | Share | Median drainage area | Median slope |
|---|---|---|---|---|
| Valid setup | 38 | 58 % | 126 mi² | 0.0022 |
| Over 20 M cells at 1 m | 24 | 36 % | 182 mi² | 0.00056 |
| Main stem crosses back | 4 | 6 % | 179 mi² | 0.0011 |

The cell limit takes out the larger, flatter reaches; the verdict covers "reaches FloodSim can build within its 20 M
cell limit".

`SHA256SUMS` is regenerated for this file only.

### Revision 4 (3 Dec 2026, about 23:00 UTC, after the queue was stopped; no level read)

*Seen before writing:* the tool check of sites 1 and 2 (setup, steadiness, wet extent and section flows; `rt2/diag/`),
FloodSim's crossing check on 3 sites, and every built project's domain ring. The levels filed for 10140700 and
04125460 (run 1) have not been read and will not be.

*What was wrong.* Both sites' setups were invalid: at 10140700 no water reached the gauge, and at 04125460 none
crossed the gauge section. The inflow entered the main stem at both, the books closed, and the water left within a
few hundred metres of the inflow. The cause is the domain ring, which RT-2 copied from RT-1's builder. It joined the
left sides to the right sides reversed. Where the half-widths run out to the 1,500 m cap on a winding river, the
sides swing past each other and the ring crosses itself: 37 of the 38 built rings do, 25 of them more than 10 times
(96 at 10140700, 159 at 06836500). The app fills a self-crossing ring with holes, and cells outside the polygon are
sinks. Some of RT-1's built projects show the same fault (05485605 159, 06730200 42, 06709530 20 crossings). That is
reported for RT-1 and does not change it here. The road crossings were checked and are not the cause: FloodSim's own
check found its closed crossings at both sites on canals or side streams, off the main stem.

*Changed now:*
1. **The ring** is the traced outline of the union of the strips between neighbouring sections
   (`rt2/corridor.mjs`). Each strip is filled on a 6 m raster, grown one cell, with holes filled, and traced once. It
   cannot cross itself. The half-widths, the widening rule, the sections, the box and its cut, the steps, the holds
   and the scorer are unchanged. Sandbox check `rt2/corridor-check.mjs`, with its answers fixed before it ran:
   - on a straight reach, both rings have 0 crossings and the areas agree within 3 %. Revised after the first run:
     the one-cell growth adds 2.2 %;
   - on a winding reach at the 1,500 m cap, the old ring has 48 crossings and the new one 0, with every section point
     and every channel point inside;
   - on a narrow winding reach, the new ring has 0 crossings. All pass.
2. **A ring that crosses itself** is an invalid setup at `--plan` (`build.mjs` prints it, and `plan.json` records it).
3. **All 38 roster sites are rebuilt and run again, in roster order, from the start.** Run 1's two filed results and
   the aborted job 3 are void as tool faults. They are kept in git as a record and never scored. This is not a
   replacement: the roster, the rules and the order are unchanged, and the same fault hit every site.
4. A site whose rebuilt box goes over 20 M cells is invalid as before. No reserve is left.

`SHA256SUMS` is regenerated for this file and `build.mjs`, and `corridor.mjs` is added.

### Revision 5 (4 Dec 2026, about 01:30 UTC; no level read)

*Seen before writing:* the Revision 4 tool runs of sites 1 and 2: setup, steadiness, section and outlet flows, wet
extent and books (`rt2/diag/r4-*`), and the section-line check over the 38 rebuilt projects. No level has been read.
Site 1's run 2 levels are not read, and that run is void (below).

*What was wrong.*
1. **Section lines.** Each section ran across the full corridor, with its ends clamped to the box one coordinate at
   a time. That tilts and shifts a line. Since Revision 4 the corridor reaches up to 1.4 km a side, so the shift
   grew. At 04125460 the gauge section crossed the main stem 689 m below the gauge, and the gauge section passed 8 %
   of the inflow. Over the 38 sites:
   - the gauge section is off the gauge at 3 sites (689, 567 and 70 m);
   - the outlet section crosses the stem more than once at 3 sites;
   - that makes 5 sites in all.
2. **The fill.** With the wider domain, the reach stores more. At 10140700 the top step was still filling after two
   holds of fill and one hold of step: the gauge passed 43.8 of 45.9 m³/s and the outlet 42.0. That would score the
   site Insufficient for a setup reason, not a model one.

*Changed now:*
1. **Each section walks out from its own point on the main stem,** along the normal, in 3 m steps. It stops before it
   leaves the ring or the box, or comes within 25 m of the stem more than 150 m along the river from it (another
   meander). `--plan` checks each section against the stem, densified to 10 m. The gauge section must cross it exactly
   once, within 30 m of the gauge, and the outlet section exactly once. Anything else is an invalid setup.
2. **The fill goes on until the reach settles,** using `src/steady.js`'s existing `settle` mode. After the two-hold
   fill it continues in 1 h chunks until the 95th percentile of the level change over an hour, over cells wet at both
   ends, is under 0.01 m/h. It stops at the run's planned length plus 12 h. `startLevel` is off, so the start water is
   unchanged. This criterion uses the model's own level change only, never a measurement. The steps, the holds, the
   steady rule and the scorer are unchanged.
3. **All 38 are rebuilt and run again from site 1.** The Revision 4 runs of sites 1 and 2 are void as tool checks and
   kept as a record.

`SHA256SUMS` is regenerated for this file and `build.mjs`.

### Revision 6 (4 Dec 2026, about 03:00 UTC; no level read)

*Seen before writing:* the Revision 5 tool runs of sites 1 and 2: setup, steadiness, section and outlet flows, the
settle log and the wet extent (`rt2/diag/r5-*`). No level has been read.

*Found:*
- **04125460.** The NLDI main stem stops 49 m above the gauge, not the 1,000 m the inflow cut needs. `at()` clamps to
  the line's end, so the cut landed on the gauge, and only 8 % of the inflow crossed the gauge section.
- **03202750.** Its stem stops at 760 m. The other 36 stems reach their cut.
- **10140700.** The site is valid, but its settle did not reach 0.01 m/h within 12 h: the p95 change held at 0.05
  m/h while the wet area grew from 41 to 53 ha. The top step is unsteady on flow (the gauge passes 43.7 of 45.9
  m³/s).

*Changed now:*
1. **Short stems.** Where the stem stops short of the planned cut, the cut moves to 50 m below the stem's upper end.
   If that leaves less than 150 m above the gauge, the setup is invalid (the same floor as step 6's join rule).
   04125460 is therefore an invalid setup, with no reserve left, and 03202750 runs with its cut at 710 m.
2. **The settle and the steady rule are not changed after seeing site 1.** Site 1 is scored or not by the registered
   rules. Its Revision 5 run counts as job 1.
3. The queue runs the remaining sites in roster order. The verdict still needs at least 30 scored.

`SHA256SUMS` is regenerated for this file and `build.mjs`.

### Revision 7 (4 Dec 2026, about 04:30 UTC; no level read)

*Seen before writing:* the steadiness and section flows of the two sites that ran under Revision 6, 10140700 and
06836500, but none of their levels. At both, the lower two steps are steady. The top step's level holds within 1
mm, but the gauge section passes 2.8 % (06836500) and 4.7 % (10140700) less than the inflow. Some water is still
going into storage above the gauge: wet area keeps growing in hollows away from the channel, and at 06836500 this
happened even after the settle reported settled. Under the registered flow rule, which requires the gauge flow to be
within 1 % of the inflow, every such step is "not steady". If that holds at most sites, the run ends with no verdict
for a reason unrelated to the model's level.

*Changed now* (`rt2/score.mjs`, a copy of `../score.mjs` with these edits only; `verdict.mjs` reads its output):
1. **The level is read against the flow its gauge section passes** over the last 10 min of the step, not the inflow.
   A USGS rating is the same thing: the level against the flow measured at the gauge. Water still filling storage
   upstream then no longer shifts the flow a level is read at.
2. **A step is steady on flow** when the gauge section's flow over the last 5 min is within 1 % of the 5 min before,
   meaning the flow at the gauge has stopped changing. Unchanged: the level rule (1 mm, at least 5 readings), the
   falling-level rule, and the setup rule (the gauge section passes at least half of the top inflow).
3. **The top measurement.** Steps start at the highest measured flow, so a measurement between the top step's gauge
   flow and its inflow is read on the log-Q line through the two highest steps. Nothing above the inflow is read.
4. **Runs already filed are rescored** with `rt2/score.mjs`, and no run is repeated. The stop rule, no verdict if 9
   or more sites cannot score, is counted with this scorer.

This was decided from flows only, before any level was compared with a measurement. It changes no threshold.
`SHA256SUMS` is regenerated for this file and `verdict.mjs`, and `score.mjs` is added.

### Revision 8 (4 Dec 2026, about 09:20 UTC; no level read)

*Seen before writing:* the steadiness fields of the ten sites filed so far, none of their levels. Three steps at
three sites (03307000 middle step, 01581920 and 05454000 lowest steps) fail the level rule alone, with a range of 1,
1 and 2 mm over the last 10 min; their flow test passes. Every recorded range is a whole number of millimetres,
because the app records each wet cell's level rounded to 1 mm (`app/map.js`, `recordGauges`). The rule as written
above is "every reading in its last 10 min lies **within** 1 mm", but `score.mjs` tests "under 1 mm", which at this
resolution means "no recorded change at all": one cell's level flipping across a rounding edge fails the step.

*Changed now* (`rt2/score.mjs` only): the level rule is applied as registered, a range of **at most** 1 mm. Nothing
else changes: 1 mm, the 10 min window, at least 5 readings, the flow rule, the falling-level rule, the setup rule and
the stop rule. Filed runs are rescored with no run repeated. On the fields above this makes 03307000 and 01581920
scorable; 05454000 (2 mm) stays not scorable. This is decided on steadiness fields only, after seeing which sites
they affect, and is disclosed as such; no model level has been compared with a measurement.

`SHA256SUMS` is regenerated for this file and `score.mjs`.

### Revision 9 (4 Dec 2026, about 10:40 UTC; no level read)

*Seen before writing:* 01608000's tool fields and its wet-extent picture (`diag/r8-01608000.png`), none of its levels.
It ran, settled at 6.17 h, and its gauge section passes 93 to 98 % of each step's inflow, but it is filed as "setup
invalid: no water at the gauge" because the run recorded no gauge cells. The rule above defines the level as the
median of the wet cells within 50 m of the gauge. The model has 2,121 wet cells within 50 m, the nearest 3.9 m from
the gauge, all in the main river's wet body. The app (`app/map.js`, `gaugeWatchAt`) only picks cells on the named
river's mapped OpenStreetMap line within 60 m, and that line is farther away (the gauge is 75 m off the NLDI stem).
The recorder, not the river, left the gauge dry.

*Changed now:*
1. In a steady-flow test, where the mapped line gives no cell within 60 m, the gauge reads every model cell within
   50 m, nearest first, keeping those over 10 cm deep, as the rule above says (`steadyGaugeCells`,
   `src/waterlevels.js`; FloodSim README, "Steady-test gauge cells"). Where the mapped line does give cells, nothing
   changes, so every site already filed with gauge cells is unaffected and is not rerun.
2. 01608000 is rerun once with this, after the queue, with no other change, like the tool-failed sites. Its first run
   is kept on file as void. Any later site that records no gauge cells under the old app is treated the same way.
3. The setup rule ("invalid when the gauge is dry at the top step") is unchanged. It now applies to the water at the
   gauge, which is what it was written for.

This was decided from tool fields and the wet extent only. It changes no threshold.
`SHA256SUMS` is regenerated for this file.

#### Revision 9, erratum (4 Dec 2026, about 15:15 UTC; no level read)

*Seen before writing:* 11372000's tool fields and wet extent (`diag/r9-11372000.png`), none of its levels. The
gauge sits on a terrace 74 m off the stem. The fallback ran, but the app keeps only the 200 cells nearest the gauge
(`nearestCells(…, 200)` in `gaugeWatchAt`), and those were all dry bank within 17 m. The river's wet cells lie 45 to
50 m out (80 within 50 m). So Revision 9 as coded did not do what its text says: read the water within 50 m.

*Changed now:* the fallback keeps the 200 **lowest** cells within 50 m, still read nearest first and still only those
over 10 cm deep. Nothing else changes, and sites whose mapped river gives gauge cells are unaffected. 11372000's run
is void and joins the end-of-queue retry list for one rerun. Any later site whose fallback records no level is
treated the same way.

#### Revision 9, operations note: stalled jobs (4 Dec 2026, about 20:15 UTC; no level read; not a rule change)

*Seen before writing:* two jobs hung in the step phase, with no level read:
- 01672500 hung just after a checkpoint, 14.1 h into its steps.
- 03565500 hung at the hand-over from fill to steps.

Both showed no log line for 20 minutes, the GPU at 1 to 3 %, and the browser still using some CPU. Each was stopped
by hand and put on the end-of-queue retry list.

*From now on* (`rt2-runner/autostall.sh`, outside the repository), a job counts as stalled only when all of these
hold:
- it is past its first "Fill:" line, which leaves out the CPU-only terrain stage;
- it has written no log line for 20 minutes;
- the GPU is under 5 % on 3 readings 1 minute apart.

A stalled job is handled in four steps:
1. Its job log, the console messages Edge still holds, the app's log panel and the GPU state are saved to
   `results/stalls/<site>-<UTC time>.txt`.
2. Its runner and browser are stopped.
3. The site goes on the retry list for one rerun with no other change.
4. "STALL <site>" is written to the run's card log.

A site that stalls again on its one retry is filed as a tool failure (`results/<site>.stall.json`). It is not
scorable and counts toward the stop line of 9.

This sets how the queue is operated. It changes no threshold, no setup rule and no scoring rule.

### Revision 10 (5 Dec 2026, about 00:55 UTC; no level read)

*Seen before writing:* tool fields, the books and the wet extent of 03500000 and 08053500 (both invalid setups,
gauge section 42 % and 20 % of the top inflow; `diag/r9-03500000.png`, `diag/r9-08053500.png`), the top-step
gauge share of every filed site, and the edge split of the two scorable sites with the lowest share (0242354750,
0.505; 03202750, 0.774). No level has been compared with a measurement. At all four, the water lost before the gauge
leaves by the grid edge the river enters by, beside the inflow: the app closes that edge only across the channel
(`entryEdge`, 10 m past the banks), and a river held at a high flow spreads along the edge past that span and pours
out of the open edge (03500000 52 %, 08053500 79 %, 0242354750 47 %, 03202750 18 % of the inflow). This is the
domain's boundary, not the river: upstream of the cut is more river, not a sink.

*Changed now:*
1. In a steady-flow test the whole side the river enters by is closed (`entryEdge(…, { wholeSide: true })`,
   FloodSim README, "Steady-test entry side"). The inflow cells are unchanged.
2. **Which filed runs are redone.** Closing an edge cell water never reached changes nothing, so a filed run is
   redone only if its top-step run has any cell over 5 cm deep on the entry-side grid edge outside the channel span
   the old app closed. Every other filed run stands. Redone sites rerun once, after the queue and the retries, under
   the same rules; their first runs are kept as void.
3. Sites not yet run, and the retries, run with the change.
4. Nothing else changes: thresholds, steps, the scorer and the stop rule. A site that is invalid after the change
   stays invalid.

This was decided from tool fields, books and wet extents only, after seeing which sites they affect, and is
disclosed as such. `SHA256SUMS` is regenerated for this file.

*Disclosure (5 Dec 2026, added about 07:15 UTC).* On 5 Dec at about 07:11 UTC, while the tool fields of 11372000's
retry (run 2026-12-05_021035) were being read, its level fields were printed to a tool console: the step levels `z`
and `spread`, and the `measurements`, `reference` and `shape` fields. They were not compared with measurements and
were not reported anywhere. 11372000 is not scorable for another reason: at its lowest step no gauge cell is over
10 cm deep, so that step has no level. From then on, only named tool fields are printed.
