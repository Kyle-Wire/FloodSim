# Sunny-day tidal flooding fast loop (coastal P3)

*Written 9 Dec 2026, before any model run at these sites and before any FloodNet depth was compared with a model.*

Why: FloodSim carries a tide edge, NOAA extreme water levels and sea-level rise (`src/compound.js`), and reports will
show sea-level and 100-year high-water scenarios (CHI D96). None of it has been compared with a measured street depth.
High-tide flooding with no rain is the cleanest test of the tide edge: one forcing, known to the centimeter.

## Data
FloodNet NYC street sensors through NYC Open Data (`kb2e-tjy3`, `aq7i-eu5q`, read 9 Dec 2026): 67 sensors marked
tidally influenced, 2,480 flood events at them. Licence note as in `benchmarks/pluvial/FASTLOOP.md`. Water levels:
NOAA CO-OPS predictions and verified observations at the gauge FloodSim picks for each site (public domain).

## Episodes and split (by rule, `select.py`)
A tidal day is a local day with at least 10 tidal sensors recording a flood and at most 2 non-tidal sensors doing so
(the no-rain proxy). Consecutive days form one episode. Fourteen episodes qualify; in date order they alternate
DEV, TEST, SEALED:

| Episode | Days | Role | Tidal sensors wet / active | Median peak |
|---|---|---|---|---|
| 9 Jan 2024 | 1 | DEV | 10 / 28 | 2.3 in |
| 13 Jan 2024 | 1 | TEST | 11 / 28 | 20.1 in |
| 9 Mar 2024 | 1 | SEALED | 11 / 27 | 9.4 in |
| 19 Aug 2024 | 1 | DEV | 10 / 36 | 7.0 in |
| 19 Sep 2024 | 4 | TEST | 12 / 36 | 9.1 in |
| 18 Oct 2024 | 1 | SEALED | 13 / 39 | 7.5 in |
| 14 Nov 2024 | 3 | DEV | 13 / 39 | 9.2 in |
| 26 Jun 2025 | 1 | TEST | 10 / 40 | 4.3 in |
| 21 Aug 2025 | 2 | SEALED | 13 / 40 | 7.4 in |
| 18 Apr 2026 | 1 | DEV | 14 / 47 | 10.4 in |
| 15 Jun 2026 | 1 | TEST | 12 / 56 | 8.5 in |
| 10 Aug 2026 | 4 | SEALED | 14 / 58 | 5.8 in |
| 25 Sep 2026 | 1 | DEV | 14 / 58 | 7.2 in |
| 28 Sep 2026 | 1 | TEST | 13 / 57 | 7.1 in |

Disclosure: the per-episode counts, medians and maxima above (all roles) and the DEV sites' peaks on the first two DEV
episodes (`sites.json`) were seen when this was written. No TEST or SEALED depth has been read per sensor.
A day is dropped before its run if the nearest NOAA rain gauge shows more than 0.1 in that day (the proxy can miss
light rain). 9 Jan 2024 is suspect on that count (a coastal storm that week) and is checked first.

## DEV set
Eight tidal sensors active on both of the first two DEV episodes, seed 31: six wet on at least one, two dry on both.
The fast loop uses the first two DEV episodes (9 Jan and 19 Aug 2024): 16 site-episodes, 9 of them dry. The three
later DEV episodes are kept for widening. Each site is a box of about 600 m around the sensor at 1 m (2 m solver),
widened toward the shore where the box does not touch tidal water.

## What is scored
As the pluvial loop: the model's peak depth against the sensor's peak at the lowest cell within 5 m; wet means 2 in.

## Pass rule (one line)
A variant is KEPT if the median |miss| over the 16 site-episodes falls by at least 1 in against the current model and
wet/dry agreement does not fall; ready for its TEST exam at median |miss| of 6 in or less and wet/dry right at 75 %.

## Variants to try first (existing switches; no rain in any)
| Key | Switch | Why |
|---|---|---|
| T0 | `dtMode predicted`, `dtDate` the day, `dtSurge none` | what the app does today for a dated tide |
| T1 | T0 + `dtSurge custom` = observed minus predicted at that day's highest water | high-tide floods ride on a non-tidal residual of 0.5 to 1.5 ft |
| TS | T1 with drainage none | tide water comes up through outfalls and inlets; shows whether the pipe path matters |
| TG | T1 with `gwShare` on | shallow groundwater under barrier-island streets |

Order: a 3-site probe of T0 and T1 on 19 Aug 2024 first (6 short runs), widen only on a signal.

---

## Amendment A1 (10 Dec 2026, 00:20Z; tidal thread; written before any model run)

**What had been seen:** no model output. A data-only triage (T-0, `triage/`): every FloodNet flood at a tidal sensor
outside the TEST and SEALED episodes (those days and one day either side were dropped before any per-sensor read)
against NOAA CO-OPS 6-minute levels at Sandy Hook, The Battery and Kings Point, 2021 to 2026. The DEV dates' sensor
peaks were read. Charts: project files `flood-tidal/01-which-sensors-are-tidal.png`, `02-beach-84-tide-vs-depth.png`.

**Findings that change the test**
1. *The first pass rule could be passed by a model that predicts nothing.* With 9 of 16 site-episodes dry, "always dry"
   has a median miss of 0 in. The rule is replaced below.
2. *FloodNet's "tidally influenced" flag over-includes.* Of 23 flagged sensors with 8 or more dry-weather floods, 14
   flood when the harbor passes one fixed level (one threshold separates flood from no-flood high tides, CSI 0.48 to
   0.78). The other 9 (the Staten Island Midland Beach group, Snake Rd 2 and 3, two more) flood in dry weather with no
   relation to the gauge level: not a test of a tide edge. Two of the eight seed-31 sites were of that kind.
3. *At the 14, street depth is close to still water.* With the onset level right, "depth = harbor level minus onset"
   misses by a median of about 1 in at 10 of them (Theil-Sen slopes 0.7 to 1.06 in per in). So the test is mostly a
   test of the onset level: lidar ground, the gauge-to-site transfer, and the path the water takes.
4. *9 Jan 2024 is a storm, not a sunny day* (non-tidal residual 0.8 to 0.9 m on 10 Jan). It leaves the fast loop.
5. *The design tide cannot run rain-free.* `dtMode predicted` rides on a design or constant storm and the constant
   storm's floor is 5 mm/h for 5 min. T0 and T1 above are withdrawn. The dated replay (`stormSrc hist`, event `date`)
   handles a dry day: zero rain, NOAA's observed level on the open-water edges, 12 h before to 6 h after the highest
   water of the day before to the day after.
6. *FloodNet publishes floods, not uptime.* A zero on a tide 0.15 m or more above a sensor's own fitted onset is
   treated as an outage and left out (`score.py` prints each).

**DEV set (replaces the seed-31 sites for the fast loop):** seven boxes holding the 14 tide-driven sensors
(`boxes.json`), drawn to reach open tidal water. DEV dates: 15 Nov 2024, 25 Sep 2026, 19 Aug 2024, 18 Apr 2026 (the
DEV episodes) and 1 Mar 2025, an ordinary spring tide picked by rule (first 2025 day with Sandy Hook high water 1.10 to
1.18 m NAVD88, the highest of its three days, no non-tidal sensor wet) as the dry control. Events outside the 14
episodes are DEV. TEST and SEALED episodes are untouched; their per-sensor depths are still unread.

**Scored:** per site-tide, the model's depth at the sensor against the sensor's peak from 2 h before to 5 h after the
high water the run simulated. Baselines on the same rows: B0 always dry; B1 lidar bathtub (gauge high water minus the
model's ground at the sensor); B2 the sensor's own fitted still-water line (a ceiling, not a model; 3.8 in median on
the four big DEV tides).

**Pass rule (one line):** ready for its TEST exam when, over the scored site-tides, the median |miss| on wet readings is
6 in or less, wet/dry is right at 80 % or more with the control date in, and it beats B0 and B1 on median |miss|; a
variant is KEPT when it gains 1 in or more of median |miss| without wet/dry falling.

**Variants**
| Key | What | Why |
|---|---|---|
| TO | dated replay, drains as built (base) | what the app does today |
| TO-S | TO with `drainSrc none` | whether the pipe path matters (outfalls back up; the near-house thread owns drain settings) |
| TG | TO with `gwShare` on | shallow groundwater under barrier-island streets |
| TA | TO with the edge level scaled for back-bay amplification (to build, off by default) | only if the onset errors lean one way by bay |

**Order:** one smoke run (Hamilton Beach, 15 Nov 2024) to prove the tooling, then the 6-run probe: Hamilton Beach,
Beach 84 St and City Island on 15 Nov 2024 and 1 Mar 2025. Widen only on a signal. `run.sh` queues behind
`wait_for_gpu.sh`.

**A1 note 2 (10 Dec 2026, 00:35Z, before any model run).** The compound thread's TEST episode is 26-27 Sep 2026 (rain
plus tide). The dated replay for 25 Sep 2026 loads 24 to 26 Sep and would have simulated the 26 Sep storm tide, so the
DEV date moves to 24 Sep 2026 (highest water of 23 to 25 Sep is 25 Sep 11:48 UTC, 1.26 m at Sandy Hook, dry) and
26-27 Sep join the held-out days in `score.py` and `triage/`. Disclosure: before this note the triage table held 48
tidal-sensor events from 26-27 Sep and a scorer dry-run printed the peaks of the scored sensors at the 26 Sep 12:30
UTC high water. No model was compared with them. The onset fits used dry-proxy tides only, which excluded that tide;
`onset.csv` is kept as fitted (26 Sep 00:18 UTC, a dry tide on local 25 Sep, was in it).

## Amendment A2 (10 Dec 2026, after the 6-run probe; post hoc, said so)

Seen before writing this: probe `results/20261210T0526Z.json` (TO fails: wet median |miss| 7.2 in, wet/dry 69 %;
bathtub B1 2.3 in, 92 %) and `pathcheck/FINDINGS.md`.

1. **Where the model is read.** The probe read the model at the sensor's exact point. FloodNet points sit a few
   metres off the street they hang over, and at Hamilton Beach the same run has 0.12 to 0.39 m of water within 5 m of
   sensors that scored 0. From now on the model AND the bathtub B1 are read at the deepest open (non-building) cell
   within 5 m of the point. Because this was chosen after seeing that it helps (TO on the 6 wet readings of
   15 Nov: 8.9 in at the point, about 4.6 in within 5 m), every table shows both readings, and the point reading
   stays the one quoted for the first probe.
2. **Variant TSH, shore outfalls** (`shoreOutfalls`, off by default, `src/drainage.js` option `shoreWater`). The path
   check found that no outfall in either box feels the tide: the synthetic network ends only at mapped streams and at
   the edges of the area, as NORMAL off-site outlets, so pipes only carry tide water away (141,208 m³ at Hamilton
   Beach, backflow 0), and Beach 84 St sits in a pocket behind a 1.63 to 1.80 m crest that no surface route crosses on
   a 1.46 m tide. TSH makes a street end within 30 m of open water an outfall that takes the tide level.
   Rule, written before any TSH run: KEPT if the wet median |miss| (5 m reading) falls at least 1 in against TO on the
   same readings without wet/dry falling, and Beach 84 St is wet on 15 Nov 2024. The dry control date must stay
   right before it goes wider (it can over-flood on ordinary tides: run 1 Mar 2025 next if kept).
3. TO-S (drains off) stays as a diagnostic at Hamilton Beach: it shows how much the pipes draining the tide away costs.

## Result log and Amendment A3 (10 Dec 2026, after TO-S and TSH)

- **TO-S (drains off)**, `results/20261210T0727Z-S.json`: point reading 8.88 → 5.71 in, wet/dry 3 → 4 of 6: KEPT by
  the rule as written (point). At the 5 m reading it gains nothing (5.38 → 5.43). The whole effect is 102nd St. A
  diagnostic, not a candidate: real streets have drains.
- **TSH (shore outfalls, first shape)**, `results/20261210T0805Z-SH.json`, `pathcheck/tshcheck.json`: Beach 84 St goes
  from dry to 11.8 in at the point (14.5 in within 5 m; sensor 21.6 in), wet/dry 6 of 6 at 5 m, mean |miss| at 5 m
  8.2 → 5.9 in, but the median moves 0.01 in. **NOT KEPT under the A2 rule as written**; the rule is not changed
  after the fact. The mechanism works (the tide comes up through inlets J91 and J87), and nothing changes at Hamilton.
- Faults found in that shape, fixed before any rerun: (1) 5 of 7 shore outfalls landed on dry ground 0.3 to 0.7 m
  above the tide, because the water mask overlaps the banks: the outfall now goes to the LOWEST water-mask cell within
  30 m. (2) Start-up shock: empty pipes took the whole tide head at t = 0 (heads to 11.6 m, 51 nodes over their rims in
  the first 3 min): the stage at stream outfalls now ramps from the invert over 900 s when the switch is on
  (`Coupler` option `stageRamp`, 0 = as before). (3) SWMM continuity −1.39 % at Beach 84 St: watch it on the rerun.
- **A3, rule for the rerun (TSH2), written before it runs.** The median over 6 readings cannot see one sensor going
  from a 21.6 in miss to a 7 in miss, so TSH2 is judged on the full DEV probe set instead (3 boxes × 2 tides, 8 wet
  readings, 5 m reading): KEPT if the wet median |miss| falls at least 1 in against TO (5.29 in) OR the count of wet
  readings missed by more than 6 in falls by at least 2 with the median no worse, AND the 1 Mar 2025 control keeps
  every dry sensor dry, AND no start-up shock (no node over its rim in the first 15 min), AND continuity within 1 %.
  It still has to beat B1 before any TEST look; TSH2 alone is not expected to.
- Queue: no tidal GPU run until the surge thread's probe 2 finishes (agreed 10 Dec 07:45Z).

## Amendment A3.1 (10 Dec 2026, 15:05Z, before the rerun): sandbox first, fewer runs, places picked for the fault

Kyle's rule (10 Dec, 9:06 AM ET): research, compressor, sandbox, and only then long runs, at places specific to the
problem. `shoreOutfalls` had gone to a real tide without a closed case. Done now: `benchmarks/tidal/sandbox/`
(`CASES.md`, answers fixed first). It passes T1 to T8 and it found two more faults before any GPU time:
- with the switch on, every node within 30 m of water became its own outfall and, having no pipe coming in, was
  dropped with its inlet: waterfront streets lost their drains (why no outfall sat at the end of Beach 84 St). Fixed:
  a lone shore outfall keeps its inlet and gets its pipe to the water.
- D1 reproduces the Hamilton Beach effect: with free off-site outlets the street stands 0.28 m below a 1.46 m tide
  (3,542 m³ carried out in 8 h). Fix, part of the same switch: off-site outlets of a shoreline network get the tide
  as tailwater behind a flap gate (`tideGate`; T7 reaches 1.459 m, nothing enters through them; T8 still drains at
  low tide). Gated outfalls are never ramped (compound K5).
Rerun = **TSH3**, 4 runs instead of 6: Hamilton Beach (edge drains carry tide away) and Beach 84 St (drain-only
pocket), 15 Nov 2024 and the 1 Mar 2025 control. City Island is not about either fault and runs only if TSH3 is kept.
Rule (A3, restated for these 10 scored site-tides, 7 wet, 5 m reading): KEPT if the wet median |miss| falls at least
1 in against TO on the same readings OR the count of wet readings missed by more than 6 in falls by at least 2 with
the median no worse; AND every sensor dry on 1 Mar 2025 stays dry; AND no node over its rim in the first 15 min; AND
SWMM continuity within 1 %. It must still beat B1 before any TEST look.

## Amendment A3.2 (10 Dec 2026, about 22:50Z; commit times are the record): TSH3 result, its two faults explained, and no rerun yet

**TSH3 result (results/20261210T2210Z-SH3.json): NOT KEPT.** 12 scored site-tides, 7 wet. Wet median |miss| at 5 m
5.87 to 5.87 in (point 8.55 to 5.87); wet misses over 6 in 3 to 2 (Davenport Ct 6.03 to 5.95, a threshold crossing);
dry control 5 of 5 dry; 12 and 10 Hamilton nodes over their rims in the first 15 min; SWMM continuity -4.1 to -12.9 %.
B1 2.44 in. Real changes: Beach 84 St 0 to 14.4 in (21.7 measured), 102nd St 4.8 to 13.6 in (9.2 measured); Hamilton
off-site outflow 140,731 to 3,314 m3.

**The two guard failures, both reproduced in the sandbox and fixed on the CPU (sandbox CASES.md, T9 and S cases):**
- Continuity: not real water. SWMM books a stage held above a shut flap gate as water stored in the outlet pipe.
  The estimate from pipe sizes matches the gap to within 2 m3 at Beach 84 (pathcheck/sh3faults.json). Fix: a
  tide-gated outlet is given the tide only while its upstream node holds water. T8 -7.06 to +1.92 % (still over the
  1 % line on an 83 m3 flow: logged as a fail of that check).
- Start-up surge: real. Pipes start empty under a standing tide (1.15 m at the start of 15 Nov), fill in a rush and
  overshoot at the far ends by 0.37 to 0.96 m. A 720 m dead-end chain on SWMM alone gives 0.385 m; the 900 s ramp
  only moves it. Fix: `toINP` `hotStage` (open tidal networks start filled to the starting tide), no ramp: 0.042 m.

**No GPU rerun on these fixes alone.** Neither fault touched the peak depths (the surge is over 11 h before the peak
and the phantom water never leaves the pipe), so a TSH4 would score the same depths and fail the same depth rule.
The depth problem is the thing to work on, on the CPU first: (1) Beach 84 St has no outfall at its end (J91 reaches
O49X through six pipes, 160 m away; dry on 1 Mar); (2) Hamilton fills too slowly (Davenport Ct 13 of 19 in, 1st St
6.6 of 12.9 in) while the bathtub is close: water does not arrive in the 1 to 2 h the tide stands above the street.
Rule for the next real run (TSH4), unchanged from A3.1, with one clarification made before any run: SWMM
continuity is also reported as m3 (in - out - flooding - change in stored), because a per cent of a near-zero
throughflow is not a stable number; the 1 % line stays the rule.

## Amendment A4 (10 Dec 2026, 23:15Z by the commit clock, before any run): the tide input, a local bay gauge (variant TI)

CPU finding (pathcheck/baygauge.json, DEV dates only): every run so far put The Battery's level on the edges of the
Jamaica Bay boxes. USGS gauges inside the bay (Inwood 01311850, Rockaway Inlet 01311875; water-surface elevation in
NAVD88, 6 min) peak 0.10 to 0.22 m higher on all five DEV dates, and over 30 days the daily high stands 0.12 to
0.17 m higher (sd about 0.05 m): steady, not one day's wind. With the Battery the most Beach 84 St can reach on
15 Nov 2024 is 17.3 in (observed 21.7); with Inwood 21.2 in. On 1 Mar 2025 the Battery peak (1.112 m) is below the
street drain's rim (1.21 m), Inwood (1.292 m) is above it.
New input `tideSite` (a USGS site number; empty = the nearest NOAA station, identical to before; unit-tested in
run-validate-tests). Gauge fixed before any score: Inwood 01311850 for hamilton and beach84 (nearest bay gauge to
both). City Island keeps Kings Point.

**TI** = base model, drains as in TO, `SET=tideSite=01311850`, the same 4 runs as TSH3 (hamilton, beach84 ×
2024-11-15, 2025-03-01; 12 scored site-tides, 7 wet, 5 m read; TO on the same 12: wet median 5.87 in, 3 wet misses
over 6 in, wet/dry 11 of 12).
- KEPT (the bay gauge becomes the edge level for these boxes) if the wet median |miss| falls at least 1 in against TO
  AND wet/dry right does not fall by more than one reading. Known risk, stated now: at the bay's level the bathtub
  already wets three Hamilton sensors that stayed dry on 1 Mar; if the model does too, that counts against it here.
- B1 is shown with both gauges. The model still has to beat the better B1 before any TEST look.
- If TI is kept, the drain switch is retested on top of it (TSH4 = TI + shoreOutfalls with the A3.2 fixes, same 4
  runs, A3.1 rule against TI). If TI is not kept, no drain run: back to the CPU.
- 1st St/104th St on 15 Nov implies street water at 1.72 m, above every gauge: scored as it is, flagged, not dropped.

## Amendment A5 (11 Dec 2026, about 10:50Z, before any new run): TI result, the sensor read is replaced, one retest

**TI result (results/20261211T1016Z-I.json, pathcheck/ticompare.json): NOT KEPT under A4.** 5 m read: wet median
|miss| 5.87 to 6.26 in, wet/dry right 10 to 9 of 12 (A4 quoted TO as 11 of 12; the committed TO rows give 10; the
verdict is the same). At the sensor point: 8.55 to 3.74 in, wet misses over 6 in 4 to 2. Russell St 1 wets on the
1 Mar control (3.2 in). Beach 84 St is dry on both tides. That verdict stands and is not rescored.

**Why the read changes (pathcheck/readcheck.json, CPU, DEV dates only; post hoc, said so).** The A2 read (deepest
open cell within 5 m) was chosen after the first probe, when the model under-filled. The read check shows it adds
water: the model surface is flat within 5 m, so "deepest cell" is just "lowest ground nearby", 0.07 to 0.42 m below
the sensor's own ground. The sensor's ground can be trusted at 5 of 6 sensors (each sensor's flood-onset tide on the
Inwood scale agrees with lidar at the point within 0.10 m; Davenport Ct 1 floods only 0.44 m above its ground, not
explained). So the A2 read flattered the under-filled Battery runs and penalised a run with the right level.

**Read from now on (fixed before any new score; applies to new tests only):** model water level = median water
surface on open wet cells within 5 m of the sensor; depth = that level minus lidar ground at the sensor point, never
below 0; wet = 2 in or more. B0 and B1 are read at the point. The A2 5 m read and the plain point read are still
printed beside it, never used for a verdict. 1st St/104th St stays flagged, scored as it is.

**Retest TI2 (one look).** TO against TI (`tideSite=01311850`) at hamilton and beach84 on DEV tides not yet used for
any TI or drain score: 2024-08-19 and 2026-04-18. Existing TO runs for those box-dates are reused; missing ones are
run. Up to 8 short runs. Sandbox `--check` first.
- KEPT (Inwood becomes the edge level for the Jamaica Bay boxes) if, on the A5 read, the wet median |miss| falls at
  least 1 in against TO AND wet/dry right does not fall by more than one reading.
- If fewer than 4 wet scored readings come out of the two tides, add 2026-09-24 before reading any score.
- If kept: TSH4 = TI + shoreOutfalls (A3.2 fixes) on the four A4 runs, A3.1 rule against TI, A5 read. If not kept:
  back to the CPU; no further tide-gauge runs.
- Still owed before any TEST look: beat the better B1 on the A5 read.

### A5.1 (11 Dec 2026, about 11:00Z, before any TI2 run): dates changed, nothing else

Only tide gauges and rain were read to decide this, no sensor depths. 2024-08-19 is dropped (4.6 to 5.6 mm of rain
in the hour before high water; the scorer refuses replays over 2.5 mm). The 2026-09-24 fallback is dropped (the
replay window's highest level is a rising tide running into the held-out 26 Sep). TI2 is now TO against TI at
hamilton and beach84 on two tides, 8 runs:
- 19 Apr 2026, about 02:00 UTC (replay date 2026-04-18; Battery 1.323 m, Inwood 1.542 m). 102nd St was removed on
  3 Apr 2026, so up to 5 readings.
- 14 Nov 2024, about 11:20 UTC (replay date 2024-11-13 so the window does not pick the 15th again; Battery 1.390 m,
  Inwood 1.530 m). Same DEV episode and sensors as 15 Nov, the tide that shaped the A5 read: not independent of it,
  said now.
Verdict: the A5 rule on the pooled readings, AND the April tide alone must not get worse (its wet median |miss| on
the A5 read must not rise against TO). Each tide is also shown on its own. If fewer than 4 wet scored readings in
the pool, add the 16 Nov 2024 tide (replay date 2024-11-17) before reading any score.

### A5.2 (11 Dec 2026, about 11:50Z; after TI2 run 1 of 8 started, before any score or sensor depth was read): the rain screen counts the tide window only

Found while run 1 was going: the app starts a dated replay at the wettest hour of its 3-day window, so the April
runs carry 3.56 mm (Hamilton) and 2.54 mm (Beach 84) of rain that fell about 31 hours before high water, and the
scorer's 2.5 mm screen (written for the whole replay) would refuse all four. Rule change, made after launch and said
so: the screen counts rain from 12 h before to 6 h after high water (the window the dry-day rule was meant for).
April counts 0 mm there; 19 Aug 2024 (rain 1.5 to 2 h before high water) is still refused. The rain is the same in
the TO and TI runs and is real weather the sensors also saw. Guard: for each scored sensor the scorer also prints
the model depth 6 h before high water; a reading with 0.5 in or more there is flagged as possibly rain water and
shown, not dropped. Nothing else in A5 and A5.1 changes. Run-time note: these replays cover 38 to 41 h, about 45 min
(Hamilton) and 30 min (Beach 84) a run.

## Amendment A6 (11 Dec 2026, about 16:00Z): TI2 stopped, inputs checked, what is built next

**TI2 was stopped at 1 of 8 runs** (Kyle, 14:18Z: stop, fix the inputs, then try again). No score was read. Run 1 and
the 8 built projects are kept on THE-COW. A5, A5.1 and A5.2 stay as written for a later restart.

**Inputs check (pathcheck/inputs.json, FINDINGS.md; CPU, DEV sensors only, nothing fitted to a score):**
- Gauge: one datum offset per gauge is NOT supported (held-back Inwood sensors: 1.5 in before, 5.7 in after). No
  offset is applied. Inwood stays the candidate edge level for Jamaica Bay.
- Ground: NYC 2017 topobathy lidar reads 0.6 to 3.4 in above the model's USGS 3DEP ground on the streets of all 7
  boxes; 14 of 30 sensors differ by more than 2 in. At the four open Hamilton streets the map onset misses by 2.2 in
  with model ground and 0.9 in with city ground (picked after seeing it: a lead).
- Path: 6 of 13 sensors flood 8 to 25 in before any land path opens in either survey (Beach 84 St x2, Beach 59th,
  35th, 38th, Church Rd). Five flood within -1 to +5 in of street level: water arriving through storm drains.
- Outside review (stage ghost left stale when the tide drops below the bed): not real beyond a 1 cm film on edge
  cells above low tide (sandbox `risefall.mjs`).

**Built next, each behind an off switch (off = identical), sandbox before any GPU run:**
1. **Drain path with the city's own outfalls.** `shoreOutfalls` now also takes mapped (utility) outfalls (street
   ponding thread, sandbox M0 to M2, on main). CPU first: at beach84, edgemere and arverne, list the mapped outfalls
   on tidal water, the pipe path from each drain-flooded sensor to one, and the grate/rim level against the observed
   onset. Forecast written before any run: with Inwood on the edges and the drain path on, the drain-flooded sensors
   wet within 6 in of observed at 4 of 5 Rockaway sensors; without the drain path they stay dry.
2. **Ground source.** A box-level option to take ground from a second open lidar survey where one exists. Not built
   until the cheap test passes: map-onset miss at ALL open-path DEV sensors (not the four picked ones), model ground
   against city ground, on sensors split in half by seed 31; keep the idea only if the held-back half improves by
   1 in. Otherwise ground stays as it is and its 2 to 3 in spread is carried as the stated uncertainty.
3. **Retest (replaces TI2).** One look, A5 read, rain screen as A5.2: variants TO, TI, TI+drain path at beach84 and
   one of edgemere/arverne (whichever has more drain-flooded DEV sensors) plus hamilton TI as the open-path control,
   on 19 Apr 2026 and 14 Nov 2024. KEPT rule for TI+drain path against TI: wet median |miss| falls at least 1 in,
   wet/dry right does not fall by more than one, SWMM continuity within 1 %, no node over its rim in the first
   15 min. Also printed: water level against time at each sensor (onset time and lag after high water), and a GPU
   run of the `risefall` case against the CPU answer.

### A6.1 (11 Dec 2026, about 16:45Z, before any run): the retest is cut to a 5-run probe on one tide

CPU results first (pathcheck/drainpath.json, FINDINGS.md): with the app's estimated (synthetic) drains and
`shoreOutfalls`, the drain path opens within 6 in of the observed onset tide at 4 of 5 Rockaway drain-flooded
sensors (Beach 84 St x2, Beach 35th, Beach 38th; Beach 59th's path ends at a gated off-site outlet and stays shut).
Church Rd is the warning: its modelled drain opens 19 in too low. The held-back ground test fails its rule (2.2 in
with either ground, gain 0.1 in against 1 in; 7 sensors): ground stays as it is, and no ground switch is built.
Sandbox on 5c8d835: run.mjs (M0 to M2 included) and surge.mjs pass. The city's mapped outfalls stay OFF (licence
not stated on the record; only 2 of 23 usable by the builder): estimated drains only.

**Probe TD (5 runs, one tide: 19 Apr 2026, replay date 2026-04-18; A5 read; rain screen A5.2):**
- beach84: TI, TID. edgemere: TI, TID. hamilton: TI (its TO exists: TI2 run 1).
  TI = `tideSite=01311850`. TID = TI + `shoreOutfalls=true` (estimated drains, hot start, tide gate).
- Check before comparing any pair: both runs peak on the same tide (the window follows the gauge's highest point).
- Forecast, written now: TID wets Beach 84 St, Beach 84 St (2) and Beach 35th within 6 in of observed and Beach 38th
  within 4 in (its ceiling is about 5 in); under TI all four stay dry. Hamilton TI beats Hamilton TO by 1 in or more
  on the wet median.
- TID KEPT against TI if, pooled over the beach84 and edgemere readings: wet median |miss| falls at least 1 in,
  wet/dry right does not fall by more than one reading (a street that stayed dry in life must stay dry), SWMM
  continuity within 1 %, no node over its rim in the first 15 min.
- Hamilton TO vs TI on this tide is shown beside it, not part of the TID verdict; it is the first clean (unused
  tide, fixed read) look at the bay gauge. The 14 Nov 2024 tide is held back for a second look only if this one
  gives a signal. Also printed: level against time at each sensor (onset time, lag after high water).

## Amendment A6.2 (11 Dec 2026, 20:25Z; written before any TD run has started, no TD score read)

From the compound thread's 29 Sep 2023 runs (FloodSim PR 64; a different storm, their data, not read by us):

- 1st St/104th St sits in a closed hollow that spills at 1.41 m, has no inlet and filled with rain on that storm.
  It has been flagged here since 10 Dec (it implies 1.72 m water, above every gauge). In TD the Hamilton numbers
  are printed twice: all sensors (the verdict, as written in A6.1) and without 1st St/104th St (shown beside it).
- Russell St 2's mapped point looks about 15 m off. It is not in our Hamilton scoring set; it stays out.
- 102nd St: no sill on its land route, but the last 130 m is a 2-10 cm sheet that had not arrived when the tide
  turned. For 102nd St the level-against-time print (A6.1) is read for this: does the model's water arrive later
  than the sensor's onset? No change to the verdict rule.
- calibration.csv reads the 2 m cell. The A5 read (score.py) already uses the lidar ground at the point; no change.

**A7 (12 Dec 2026, 17:40Z): held-out exposure at Beach 35 St/Beach Channel Dr.** Compound's THE-COW session saw Beach 35 St
flood rows (start, end, depth, duration) for 9 Mar 2024 (SEALED, two rows) and 12 Jan 2024 (inside the 13 Jan 2024 TEST
episode's ±1 day) before a date guard was in place (compound EXP-2026-513 A2, a0ea095). Nothing was matched with rain or tide or
used. Rule: Beach 35 St is marked SEEN for the 13 Jan 2024 TEST and 9 Mar 2024 SEALED episodes and is left out of those
episodes' scores; every other sensor and episode is unaffected. The tidal thread itself read Beach 35 rows only for DEV
windows (8-10 Jan 2024, 18-20 Aug 2024, 13-16 Nov 2024, 17-20 Apr 2026) on 12 Dec 17:32Z.
A7.1 (coordinator ruling, 12 Dec 17:36Z): any read of a held-out value is a look. Beach 35 St's rows on the 13 Jan 2024 and
9 Mar 2024 episodes are SPENT (DEV) and dropped from the final tidal exam; to be logged as spent in the CHI test ledger with
the next tidal ledger entry.

**A8 (16 Dec 2026, cycle 2; no held-out value read): the Rockaway Inlet edge record has a step.** EXP-2026-306/307 found that
USGS 01311875 high waters rise about 0.040 m against The Battery (and about 0.06 m against Inwood) at a break on
2 Oct 2023, while the Hamilton open streets rise at most about 0.016 m against the Battery. Until the USGS site record
settles it: (a) any tidal or compound replay with tideSite=01311875 after 2 Oct 2023 carries the flag "edge may be up to
1.6 in high" in its result; (b) a verdict that turns on less than 1.6 in at such a replay is reported both ways (as
recorded, and with the step removed taking the earlier period as reference); (c) no default, pass rule or past verdict
changes. The wind set-up term (EXP-2026-308) is dropped for now and may be re-proposed only after the step is settled,
on tides or a box not used in EXP-308. The CHI test ledger holds EXP-301/303/304 and the Beach 35 St spent rows (A7.1).
