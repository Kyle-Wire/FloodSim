# Street ponding fast loop (pluvial P1)

*Written 9 Dec 2026, before any model run at these sites and before any FloodNet depth was compared with a model.*

Why: every buyer report runs rain on the block, and the only street-depth test so far (Forest Hills under Ida,
docs/METHODS.md 5.9) failed: 0.67 m RMSE, 0.15 m low, 7 of 25 flooded places dry. The river fast loop
(benchmarks/cycles/c2) does not test this.

## Data
FloodNet NYC street sensors through NYC Open Data: sensor metadata `kb2e-tjy3` and flood events `aq7i-eu5q`
(peak depth in inches and a one-minute depth series per event), read 9 Dec 2026: 496 sensors, 3,714 events. NYC Open
Data's FAQ says "There are no restrictions on the use of Open Data"; the dataset page names no licence, so the
commercial-use reading rests on that FAQ line. Only sensors FloodNet marks as not tidally influenced are used here.

## Storms and split (by rule, `select.py`)
A storm is a local day with at least 40 non-tidal sensors recording a flood and a median peak of at least 2 in.
Six storms qualify. In date order they alternate DEV, TEST, SEALED:

| Storm | Role | Non-tidal sensors wet / active |
|---|---|---|
| 30 Oct 2025 | DEV | 102 / 273 |
| 20 May 2026 | TEST | 80 / 346 |
| 18 Jul 2026 | SEALED | 64 / 380 |
| 20 Aug 2026 | DEV | 77 / 391 |
| 23 Aug 2026 | TEST | 54 / 391 |
| 12 Nov 2026 | SEALED | 42 / 395 |

Disclosure: the per-storm counts above and the DEV sites' peak depths (sites.json) were seen when this was written.
No TEST or SEALED depth has been read per sensor, and none may be until a candidate goes to its exam.

## DEV set
Ten sensors active on both DEV storms, picked with seed 31: five that peaked at 4 in or more on a DEV storm, three
wet but under 4 in, two dry on both. `sites.json` lists them. Each site is a box of about 600 m around the sensor at
1 m (2 m solver), rain from MRMS as in METHODS 5.9. Ten sites times two storms gives 20 site-storms, 9 of them dry.

## What is scored
At the sensor's cell: the model's peak depth against the sensor's peak depth, taken at the lowest cell within 5 m
(the sensor reads the low point beside its pole). Wet means 2 in (0.05 m) or more.

## Pass rule (one line)
A variant is KEPT if the median |miss| over the 20 site-storms falls by at least 1 in (0.025 m) against the current
model and wet/dry agreement does not fall; the model is ready for its TEST exam when median |miss| is at most 6 in
(0.15 m) and wet/dry is right at 75 % of site-storms or more.

## Variants to try first (each behind an existing switch; off = today's model)
| Key | Switch | Why |
|---|---|---|
| A | as the report runs it (synthetic pipes, 10-yr sizing) | baseline |
| S | drainage none | the ceiling (street sandbox F23) |
| P5, P2 | `designAri` 5, 2 | "sized for the 10-yr storm is not a 10-yr sewer" (F16); NYC's sewers were mostly built for about 1.75 in/hr |
| R | rain scaled to the nearby gauges' median ratio | MRMS read 0.8 of gauges at Forest Hills |
| X1 | 1 m solver | F12, F22: 2 m cells close 1 m gaps and lose the street crown |

Order: a 3-site probe of A, S and P5 first (about 9 short runs), and widen only on a signal. CPU or AWS while the
river fast loop holds THE-COW's GPU. Then the compressor (gridzip-lab `physlib/pluvial_terms.py`, Protocol 31) on the
misses before any hand tuning.

## Amendments
**A1 (9 Dec 2026, evening; no model run has been made or read).**
- Scoring uses the app's own point score, so every thread reads the same number from a run's `calibration.csv`: the
  highest wet 1 m pixel within 3 m of the sensor whose ground is not above the sensor's (+0.3 m), minus the ground at
  the sensor (`app/map.js scoreNow`). This replaces "the lowest cell within 5 m". `score.mjs` reads it.
- A batch cannot change the replay date or the drainage source per job, so each site-storm is its own project and S is
  a second project (`build.mjs`); P5 and P2 are batch variants of the first.
- New variant **O**: an off-site tailwater or capacity cap. The compound thread found that pipes leaving the box end
  100 m off-site at a normal-depth outlet with nothing full downstream, which may be why the synthetic network drains
  better than real sewers. Tried only after A, S and P5 are read.
- Kept drain variants are rerun by the compound thread with the tide on before they are called kept (`localTail`).

**A2 (9 Dec 2026, evening; still no model run).** Kyle's rule for every fast loop: tune one or two knobs with Bayesian
optimization (`benchmarks/cycles/bo/bo.py suggest`, FloodSim PR 56) rather than a grid, run the misses at the best
setting through the compressor (gridzip-lab `physlib/pluvial_terms.py`), and make each term it names a new switch for
the next round. Here the first knob is the drain capacity factor, after the A, S and P5 probe shows the bracket holds
the measured depths. Tuning uses DEV site-storms only; the KEEP rule above is unchanged.

## A3 (10 Dec 2026, written before the runs): baseline at all 10 DEV sensors, both DEV storms

Probe 1 scored 3 of 20 site-storms. Round 2 runs today's model only (drains "network") at the other 7 sensors on
2025-10-30, then all 10 on 2026-08-20 (17 runs). No variant is judged here, so there is no keep/drop: the result is
the baseline every later variant is scored against, read against the exam-ready line (median |miss| <= 6 in and
wet/dry >= 75 %). Engine = probe 1's plus 171d41c (per-grate backflow books; exchange untouched), so the three
probe-1 base runs stay comparable. Alongside, a CPU look at why Utica Ave reads about 10 in too deep.

## A3 result (10 Dec 2026): baseline, 10 DEV sensors, 2025-10-30

Today's model: median |miss| 4.82 in, wet/dry right 4 of 10, bias +2.17 in (exam-ready line: <= 6 in and >= 75 %).
Three sensors (Wallabout St, W 125th St, 133rd St) fall on a cell the model never wets (a building or structure in
the model grid), so their scores are artefacts. At the 7 on open cells: median |miss| 3.90 in, wet/dry right 3 of 7,
bias +4.57 in; the model is wet at 4 sensors that stayed dry or under 2 in. Every nearest grate ran full; pipes
surcharged at Utica, Bell, Ocean only. Compressor screen (gridzip-lab physics/pluvial_round2, 15-20 inputs, n = 10 and
n = 7, one storm): nothing named (largest |rho| 0.61, family p 0.55 or worse). Rows: diag/probe2-rows.json.

## A4 (10 Dec 2026, written before any run or rescore): roofs to the sewer (RS), and sensors on blocked cells

Research: the practice projects were built with roof downspouts 0 %, so all roof rain lands on the ground. New York
City's plumbing code (2022 PC 1101.2, opened) requires roofs to drain to a sewer or an approved place of disposal,
and about 60 % of the city is combined sewer (DEP sewer system page, opened). The model's own precedent: South
Street, 100-yr 1-h, roofs to the sewer cut the area over 15 cm from 5,026 to 2,332 m2 (README, Roofs and outlets).
Sandbox: roof routing is a closed bookkeeping case already in the CPU suites (run-phase1 "ground + piped shares
conserve roof rain", run-design roof drains to the nearest manhole); no new physics, so no new case.
Variant RS = `downspout: 100` (batch variant, drains "network"). Probe at the places the problem shows: the 4 sensors
the model wets that stayed dry (Linden Pl, E Gun Hill Rd, E 108th St, 51st Ave), plus the 3 other open-cell sensors
as guards, where more roof water in the pipes could make backing-up worse (Utica, Bell) or change a good score (Ocean).
Pass rule: KEEP RS if median |miss| over those 7 falls by >= 1 in from 3.90 and wet/dry right does not fall below 3
of 7. Check each run's books show roof water reaching the sewer (roofToSewer > 0), else the run is void.
Blocked-cell rule (scoring, applies to every variant alike): where the sensor's own cell is never wet in the run's
grids, score it at the nearest open cell within 5 m, then apply the app's rule from there; if none within 5 m, the
sensor is unscored. Rescore the three such sensors from the saved grids (CPU, no rerun) and report both ways.

### A4.1 (10 Dec 2026, 1:15 PM ET, before any RS run)

The compressor thread's forecast, on record before the runs (gridzip-lab results/physics/sweep38/calibration.json): RS
lowers the five over-wet sensors by 0.9 to 4.6 in but deepens the miss at the two the model already under-reads
(Ocean, Bell), so the median |miss| likely does not fall (3.90 to about 4.0 to 4.7 in), while the mean |miss| falls
(5.49 to about 4.7 to 5.1 in); 10 to 40 % chance of clearing the 1 in line. Two readings are therefore fixed now:
1. As a FIX, RS is judged by the A4 rule unchanged (median over the 7, >= 1 in, wet/dry >= 3 of 7): KEEP or DROP.
2. As a SETUP CORRECTION (roofs on the street is a wrong input for New York, whatever it does to the score), RS becomes
   the New York baseline setting if roof water reaches the sewer in every run and the mean |miss| over the 7 does not
   rise; later variants are then scored against the RS baseline. If the mean rises, it stays off and the cause
   (extra roof water backing pipes up at Ocean, Utica, Bell) is the next thing looked at.
Both are reported, with the per-sensor table, whichever way they fall.

## A4 result (10 Dec 2026, probe 3, 7 of 7 runs, roof water reached the sewer in every run: 2,198 to 7,656 m3)

| Sensor | Sensor, in | Base, in | RS, in | Miss base to RS, in |
|---|---|---|---|---|
| Linden Pl | 0.0 | 12.0 | 11.5 | +12.0 to +11.5 |
| Utica Ave | 5.0 | 15.2 | 11.2 | +10.2 to +6.2 |
| E Gun Hill Rd | 0.0 | 5.7 | 5.1 | +5.7 to +5.1 |
| 51st Ave | 1.1 | 5.0 | 4.0 | +3.9 to +2.9 |
| E 108th St | 0.0 | 3.3 | 2.5 | +3.3 to +2.5 |
| Ocean Pkwy | 4.5 | 4.0 | 1.1 | -0.5 to -3.4 (now reads dry) |
| Bell Blvd | 11.1 | 8.3 | 6.9 | -2.8 to -4.1 |

1. As a FIX: **DROP.** Median |miss| 3.90 to 4.13 in (needed a 1 in fall); wet/dry right 3 to 2 of 7.
2. As a SETUP CORRECTION: **adopted as the New York baseline** under A4.1: roof water reached the sewer in all 7 and
   the mean |miss| fell, 5.49 to 5.10 in (bias +4.57 to +2.95 in). Later variants run with `--with downspout=100` and
   are scored against the RS column above (median 4.13 in, mean 5.10 in, wet/dry 2 of 7).
The forecast made before the runs held: median 4.0 to 4.7 in (got 4.13), mean 4.7 to 5.1 in (got 5.10). Its untested
worry did not happen: pipes backed up less, not more (nodes surcharged Bell 6 to 3, Ocean 3 to 1; nearest-manhole
surcharge time Utica 33 to 21 min, Bell 54 to 39, Ocean 19 to 0; backflow 0 everywhere). Bell's start time moved from
13 min early to on time. RS shifts every site the same way; what separates the sites is still there, and it is not
one thing: Linden (grate full, pipe has room, dip holds 9.6 in, wet from light rain 6 h before the burst), Gun Hill
(nearest grate 39 m away, no dip), 51st Ave (water does not reach the grate), Utica (12 in pipe backs up), and
Ocean/Bell now too shallow. Next: compressor and one sandbox case per cause before any multi-site run.
Engines differ between base (428df15 / 199176e) and RS (3466b29) by books and off-by-default options only; base was
not rerun on the new commit.

## A5 (10 Dec 2026, 6:25 PM ET, before the runs): second DEV storm, New York baseline

The misses on 2025-10-30 look site-specific, and with one storm a site's miss cannot be told from that storm's rain or
that sensor's position. So the held stage B runs now, as data for the compressor (a second event per sensor makes
groups), not as a test of a fix: storm 2026-08-20, all 10 DEV sensors, New York baseline (`downspout 100`), base only,
10 runs overnight behind the river chain. Read against the exam-ready line, with the A4 curb-cell rule. Question it
answers, fixed now: does each sensor's miss keep its sign and rough size across the two storms (a site cause: terrain,
drains, sensor position) or not (a storm cause: rain depth, timing)? Counted as "repeats" when the sign matches and
both |miss| are 2 in or more.

## A6 (10 Dec 2026, 7:10 PM ET, before any run): real catch basins, by position

Research (CPU, `flood-pluvial/basins-real-vs-model.csv` in project files): New York's catch basin map (NYC Open Data
2w2g-fk3i, read 10 Dec 2026) has a median 1.8 times the model's assumed grates within 100 m of the 10 DEV sensors
(more at 9 of 10), and the nearest real basin is closer than the nearest assumed grate at 7 of 10 (Utica 1.9 m against
8.5 m, 51st Ave 7.0 against 16.3, Gun Hill 19.2 against 38.8). The count does not rank the 30 Oct misses (rho -0.17).
The builder lays one grate per manhole at street vertices; the engine already takes real inlets on its synthetic
pipes (`src/utilities.js` `nycdep`), but only with `?utilities=all`, because the registry holds New York's terms as
not yet read for commercial use. Test runs may use it; a report may not until that line is settled by Kyle.

Sandbox (CPU, `benchmarks/physics/street/diagnostics/`, expectation written in each file first):
- `two-grates.mjs`: a second grate on the same manhole lowers a grate-limited sag's peak 2.26 to 1.59 in, a
  pipe-limited sag's 4.79 to 4.64 in, and takes 6 % more on a kerbed grade. Count alone is a small lever.
- `grate-offset.mjs`: the same sag with its one grate moved up the street: peak 2.3 in at the low point, 5.0 in at
  5 m, 10.9 in at 10 m, 20.4 in at 20 m (no drain: 22.0 in). Position is a large lever, and it only makes water deeper.

So the test is of position, at the sensors where it is the issue. Step 1 (CPU, device): for each DEV sensor, the height
of the lowest assumed grate and of the lowest real basin above the dip's low point (`grate_above_low_in`, model and
real), and the compressor thread's `dip_alt_in`. Step 2 (GPU, only where step 1 shows the real basin at least 2 in
lower than the assumed grate): variant CB = New York baseline (`downspout 100`) built with real basins, storm
2025-10-30, at most 5 sensors plus Bell as the control that must not get more than 1 in shallower.
Rule, fixed now: KEEP if the median |miss| over the step-2 sensors falls by 1 in or more against the RS column and
Bell holds. A forecast from the compressor thread goes on record before the runs. Linden is expected NOT to move
(its real basin is 20.7 m off, farther than the assumed grate): if it moves more than 1 in the reading above is wrong.

### A6.1 (10 Dec 2026, 8:05 PM ET, after step 1, before any run): the heights, and what changes

Step 1 (CPU, THE-COW `diag/a6-grates.json`; ground rebuilt from the cached lidar, every assumed grate where the run had
it). Height above the dip's low point, in, assumed grate to real basin, using the cells the engine gives each basin:
W 125th 8.3 to 0.0, Wallabout 1.2 to -4.0, Linden 11.0 to 6.8, Bell 7.4 to 3.3, Utica 1.6 to 0.0, 51st 36.6 to 31.7,
Ocean 0.0 to 1.6, 133rd 0.0 to 3.0; Gun Hill and E 108th have no assumed grate in the dip and a real one 36-44 m off.
Two A6 lines are withdrawn before any run:
1. "Linden is expected not to move" is wrong. Its assumed grate sits 11.0 in above the low point, level with the
   ground at the sensor (10.9 in), so it cannot drain the sensor's spot; the real basin at 6.8 in can. Linden is now
   the cleanest test of the lead and is expected to FALL.
2. Bell is not a control: its real basin is 4.1 in lower too, and it already reads shallow (6.9 against 11.1 in).
Second ground source (the city's 2017 lidar, NOAA Digital Coast 9307, small windows): the dip's depth agrees within
about 1 in at Wallabout, Utica, 133rd, E 108th and Gun Hill, and disagrees at W 125th (15.0 against 0.7 in), 51st (44.8
against 3.6), Ocean (13.6 against 4.0), Linden (20.5 against 11.9) and Bell (17.6 against 11.8). That is an input lead
of its own (the model's ground holds more), kept separate from CB. 51st is left out (its low point is a pit 57 m away
that 2017 does not show).

Step 2 set, fixed now: CB at Linden, W 125th, Wallabout, Bell (real basin 2 in or more lower, in the dip) and Utica
(gap 1.6 in: expected to move less than 2 in). Wallabout and W 125th have no RS run, so 2 RS runs go first: 7 runs,
storm 2025-10-30, projects prefixed PLUVCB, built with `?utilities=all` through an untracked copy of the batch tool.
Rule: KEEP if the median |miss| over the 5 falls 1 in or more against RS. Read beside it, not in the rule: Linden and
W 125th (too deep now) should fall; Wallabout and Bell (too shallow now) are expected to get shallower, which would
say their miss is not drains. A run is void if its summary does not show real inlets (the city's service failed twice
tonight and the app then falls back to assumed grates without a message).
Confound, stated: the real-basin build also changes manhole spacing (100 m, not 60), pipe sizes, and adds real outfalls
at W 125th (4) and Linden (3). Wallabout, Bell and Utica get none and are the cleaner position test.

### A6.2 (10 Dec 2026, 8:20 PM ET, before any run): forecast on record, set cut to 3

Forecast (compressor thread, gridzip-lab f911e0a, FINDINGS-38C "Loop cycle 7"): Linden 11.5 to 5 in (0 to 9), Utica
11.2 to 10.5 (pipe-limited), Bell 6.9 to 5.4 (worse); W 125th and Wallabout unchanged at the sensor (the pool does not
reach the sensor's ground). Median gain over the 5: 0.7 in (0 to 2.2); chance the keep rule passes 35 %. Every pool
stands 9 to 14 in above its grate, so capacity, not grate height alone, holds them up.
So W 125th and Wallabout are dropped (they cannot test the lead, and they needed 2 extra baseline runs): probe 5 is
CB at Linden, Utica and Bell, 3 runs. Rule unchanged in form: KEEP if the median |miss| over the 3 falls 1 in or
more from 6.2 in (RS: Linden 11.5, Utica 6.2, Bell 4.1). If Linden falls more than 9 in, read it as the outfall and
manhole change, not the basins. The ground question (A6.1, dips deeper in the model's lidar than the city's at 5
sensors) is checked on CPU first and is the larger lead.

### A6.3 (10 Dec 2026, 9:00 PM ET, before any run): ground check result, and a weaker case for Linden

Ground check (CPU, THE-COW `diag/ground-check.json`, `ground-grates.json`): the ground lead of A6.1 is DROPPED.
Averaged over each dip the model's ground (3DEP NY_CMPG_2013 at 9 sensors, NJ_NE6County_B23 at W 125th) and the
city's 2017 lidar agree within 0.5 in at 4 of 5 sites; the large "dip depth" gaps were one to three stray low cells
at the kerb, a 2017 construction pit at W 125th, and at 51st two different starting points (a measuring error).
On the solver's 2 m ground Linden's dip holds 11.8 in at the sensor in both surveys and the model peaked at 11.4 in:
the model fills a real dip to the brim where the sensor read dry.
The drain heights of A6.1 were read on 1 m cells; the solver drains on the 2 m cell's mean. Real basin lower than the
assumed grate, in, 1 m / 2 m: Linden 4.2 / 2.0 (none on the 2017 ground), Bell 4.1 / 4.7, Utica 1.6 / 1.9, Wallabout
5.2 / 3.0. So the forecast for Linden (11.5 to 5 in) rests on a height gap half the size, and a large fall there
would point at the 3 real outfalls and changed manholes, not basin height. Probe 5 and its rule stand unchanged
(3 short runs); the compressor thread is asked whether it restates the forecast before they run.

### A6.4 (10 Dec 2026, 7:10 PM ET, before any run): forecast restated, probe 5 cut to Linden

Restated forecast (compressor thread, gridzip-lab 38ac36b; the first stays on its page, this one is scored): Linden
11.5 to 9.5 in (6 to 11.5), Utica 11.2 to 10.5, Bell 6.9 to 5.0 (worse); median gain over the 3 is 0.1 in, chance of
clearing 1 in 10 %. At 10 % the 3-run fix test is not worth the GPU: CB as a fix is PARKED without a run, not
dropped. Probe 5 is cut to ONE diagnostic run, CB at Linden, read as: real basins matter there if the sensor depth
falls 2 in or more from 11.5; a fall over 6 in points at the 3 real outfalls instead. No keep or drop comes from it.
The Linden question is now inflow and capture (a real dip filled to the brim, pipe with room, sensor dry, wet 6 h
before the burst). CPU first: where the water in the dip comes from before the burst (roofs, street upstream, rain on
the dip) against its 20,486 m2 contributing area, and what the grate takes at shallow depth.

### A6.4 result (11 Dec 2026, 6:03 AM ET): the Linden run

One run, CB at Linden, storm 2025-10-30, valid: same rain as the 10 Dec RS run (53.34 mm, 25.7 mm in the peak hour,
17,782 m3 on the box, no fallback), 83 real inlets, downspout 100, 2,199 m3 from roofs to the sewer.

| Linden, in at the sensor (sensor 0) | Base | RS | RS + real basins and outfalls (CB) |
|---|---|---|---|
| Model peak | 12.0 | 11.5 | 5.0 |
| Nearest grate took | 1,699 m3, full | 1,582 m3, full | 38 m3, not full |
| To pipes, whole box | 8,078 m3 | 6,872 m3 | 6,699 m3 |

Read by the rule written first: the fall is 6.5 in. That is over 2 in (real drains matter here) and also over 6 in,
which the rule reads as the real outfalls and changed manholes, not basin position. The books agree it is not
settled: one real outfall 124 m from the sensor (O87) carried 2,535 m3, nearly all the water from the dip's basins,
and drained freely although its pipe is below bay level the whole storm (the bay level is applied only to outfalls
the model marks as on open water; O59 has it, O87 and O103 do not). So 5.0 in is likely too low. A hand estimate, not
a run, puts the pipe water at the rain peak about 0.18 m below the lowest grate with the bay applied.
Forecast scored: restated forecast 9.5 in (6 to 11.5); result 5.0, outside the range. The first forecast said 5.
No keep or drop: one sensor, one storm. Next, each with a forecast first: real basins on the assumed pipes and
outfalls (splits basins from outfalls), and the bay level on real outfalls near tidal water (with the tidal thread).

### A6.5 (11 Dec 2026, ~7:15 AM ET, before any split run): correction, and the two Linden split runs

Correction to the A6.4 result: "5.0 in is likely too low" is withdrawn. O87 does not empty into the bay. The two city
outfall records nearest it (34 and 39 m away) discharge to a pond ("Lake/Reservoir"), which peaked at 0.22 m in the
run while the tidal creek beyond reached 1.64 m; the ground between is at least 2.06 m and one mapped culvert of
unknown size links them. So O87 should feel the pond, not the bay. The compressor thread's forecast for "bay level on
real outfalls" (7.5 in, 5 to 11) was made on my wrong description; it may restate before the run.

Two diagnostic runs at Linden, storm 2025-10-30, each one change from a run already made. No keep or drop from either.
- **S1, real basins on the RS run's own pipes and outfalls** (city basins saved in the project's drawn layer; 2 basins
  over 30 m from a pipe drop out). Forecast on record: 6.5 in (4 to 10). Rule: at 7 in or less the basins' positions
  carry most of the 6.5 in fall; at 10 in or more the outfalls and manholes carry it; between, both.
- **S2, CB with O87 discharging at its surveyed point in the pond and feeling the pond's level** (drawn pipes,
  `localTail`). My forecast: 5.0 to 6.0 in. Rule: a rise of 2 in or more over 5.0 means the free outfall flattered the
  CB run; under 1 in, the 5.0 stands.
Each run is void if its rain differs from 53.34 mm or its summary lacks the real inlets. Record per-basin inflow and
O87's flow. The repo route for S2 is now built (shore outfalls test the mapped point, 0f1da10; sandbox M0 to M2 pass);
on the real site it would also put the bay level on the off-site outlets, so S2 uses the drawn-pipe route to change
one thing only.

### A6.5 result (11 Dec 2026, ~7:25 AM ET): the two split runs, both valid

Same rain in all four runs (53.34 mm, gauge-adjusted radar, no fallback), downspout 100, about 2,198 m3 from roofs to
the sewer. S1 on the pinned code, S2 on main (c7a9722).

| Linden, in at the sensor (sensor 0) | RS | S1: real basins, RS pipes | CB | S2: CB, O87 on the pond |
|---|---|---|---|---|
| Model peak | 11.5 | 5.2 | 5.0 | 5.0 |
| Forecast written first | | 6.5 (4 to 10) | | 5.3 (4.5 to 7); mine 5.0 to 6.0 |
| Grates within 60 m | 3 | 8 | 8 | 8 |
| Their combined peak intake, L/s | 319 | 454 | 446 | 446 |
| Nearest grate took, m3 | 1,582, full | 38 | 38 | 38 |

Read by the rules: S1 is under 7 in, so the basins' positions carry the fall (6.3 of 6.5 in). S2 rose less than 1 in,
so the 5.0 stands; O87 carried 2,816 m3 with its water at 0.30 m against the pond's 0.27 m, and pipe water near the
dip stayed about 0.9 m below the lowest grate. All three forecasts held. This overturns the A6.4 reading that a fall
over 6 in means outfalls: that rule was wrong. No keep or drop: one sensor, one storm, and 5 in is still a false alarm.
The lowest real grate (37 m from the sensor) took the most, 609 m3 at 132 L/s.

Finding to follow up, not used in any number above: in S2 the box-edge outfall 317 m away (O59 in CB) handled
11,230 m3 against 374 m3 in CB and drew 1,750 m3 back up its pipe. With `localTail` an outfall drawn onto dry ground
(2.56 m here) appears to feel its own discharge ponding on its cell. S2's whole-box outfall totals are not to be used.

### A6.6 (11 Dec 2026, ~7:40 AM ET, before any run): real basin positions at the other sensors, by class

Lever: real basins on the RS run's own pipes and outfalls (the S1 build), storm 2025-10-30. Forecasts on record from
the compressor thread (gridzip PR 59, 52d3f1b), RS -> real basins, in: Gun Hill 5.1 -> 3.0 (1 to 4.8), E 108th
2.5 -> 1.5 (0.3 to 2.5), 51st 4.0 -> 3.2 (2 to 4), Utica 11.2 -> 10.5 (9 to 11.5), Bell 6.9 -> 6.0 (4 to 7.2),
Ocean 1.1 -> 0.5 (0 to 1.1); 7-sensor median |miss| 4.1 -> 3.9, 15 % chance of a 1 in gain. Its rule: sites where the
grate is full and pipes are not surcharged (intake-limited) move, pipe-limited sites barely.

Rules, by class, written first:
- **Dry-sensor sites (Linden done, Gun Hill, E 108th):** step 1 is Gun Hill and E 108th only (2 runs). Real basins
  count as the right INPUT for dry-sensor sites if both fall by 1 in or more and neither rises. If Gun Hill falls
  under 0.5 in, the Linden result does not generalise and the lever stops here.
- **Only if step 1 passes:** 51st, Utica, Bell, Ocean (4 runs). As a FIX it is kept only if the 7-sensor median |miss|
  falls 1 in or more from 4.13. As a SETUP it is adopted if the mean |miss| does not rise and wet/dry does not fall
  below 2 of 7 (the RS precedent, A4.1).
- **Wet-sensor shortfall (Bell, Ocean, Wallabout: model too shallow) is its own lead**, not judged here: rain total
  against the gauge, inflow cut by the box edge, pipes draining too freely; Wallabout's sensor datum and rain first.
Void a run if its rain differs from the RS run's or basins are missing from the summary. NYC basin data: tests only.

### A5.1 (11 Dec 2026, ~7:55 AM ET): a second score for sensors listed off the street

Written after probe 4's first run (133rd St: A4 score 1.6 in against the sensor's 13.0 in; the listed position is on
ground that never wets, the street 5 to 10 m east holds up to 13.2 in) and before any other 20 Aug run was scored.
The A4 score stays the official one and no rule changes. A second number is reported beside it for every sensor and
both storms: the **street score** = median model peak depth over the street (road) cells within 10 m of the sensor's
listed position. Where the two differ by 2 in or more the row is flagged "position-sensitive" and is not used to
argue for or against a physics lead. 133rd St's street score counts as seen-before-rule.

### A5.2 (11 Dec 2026, ~8:10 AM ET): scoring lead, what surface the sensor measures. Rule before the numbers

The street score (A5.1) flagged 6 of 10 October rows as position-sensitive (7-site median miss 4.1 in official, 1.3 in
street; wet/dry 2 of 7 against 6 of 7; nine of ten listed positions are 1 to 7 m off the model's street). So where
the sensor measures is a bigger term than any drain lever tested so far. Research (opened 11 Dec 2026): the FloodNet
design report (NYU, USDOT ROSAP dot/59897) says sensors are ultrasonic units on street sign posts, 7 to 11 ft up,
ranging to "the road/sidewalk surface", and describes the reflecting surface at its example post as the sidewalk. A
sign post stands on the sidewalk, usually a curb height above the gutter. If so, the sensor reads water above the
sidewalk at the post, and a street holding less than a curb of water reads 0.

**Level score** (third column, nothing replaced): the model's highest water LEVEL over the street cells within 10 m
of the listed position, minus the 1 m lidar ground at the listed position, floored at 0. No fitted number.
Test, fixed now, before it is computed for any row: on the 10 October rows it is a lead if wet/dry is right at 7 or
more of 10 and the median miss is under 3.0 in. It is then CHECKED on the 10 August rows (none scored this way yet;
133rd St's other scores are seen): it becomes the official score only if wet/dry is right at 7 or more of 10 there
too and its median miss is not above A4's on those rows. Otherwise A4 stays and position stays a flagged caveat.
Consequence for A6.6: the Gun Hill and E 108th runs stay queued and are reported under all three scores, with no
verdict until this is settled. Known weakness: the 1 m lidar may not resolve the curb at every post, and one sensor
(Wallabout, 18.1 in measured) may sit in the roadway or have a datum issue.

### A5.2 result and A5.3 (11 Dec 2026, ~8:30 AM ET)

**A5.2: DROP.** The level score failed its fixed test on the October rows: wet/dry right at 4 of 10 (needed 7),
median miss 5.9 in (needed under 3.0). On sloping streets the highest water level within 10 m is a thin film uphill,
not the puddle; and lidar at the listed point is not a clean sidewalk height (differences from the lowest street cell
run from -0.9 to 39.9 in). A4 stays official.

**A5.3: the publisher's own datum, rule before any number.** NYC Open Data, FloodNet Sensor Deployment Metadata
(kb2e-tjy3, column description read 11 Dec 2026) defines "Sensor Ground Height Above Local Low Point (inches)" as the
difference between the surface beneath the sensor and "the lowest point in the immediate local area, where flood
water is expected to accumulate first", and says sensors are typically NOT mounted over the lowest point, and that
the field "enables the estimation of flood depth at the deepest point in the immediate local area". So by the
publisher's definition: depth at the local low point = sensor reading + H when the sensor is wet, and at most H when
the sensor reads 0. H for the ten: Linden 4.69, Gun Hill 21.02, E 108th 1.81, 51st 10.71, Utica 11.02, Bell 9.13,
Ocean 5.98, Wallabout 9.13, W 125th 24.25, 133rd 5.08 in.

**Low-point score:** M = the model's peak depth at its deepest street cell within 15 m of the listed position
("immediate local area" is not given a distance; 15 m is fixed here, 10 and 30 m reported as sensitivity only).
Model-as-the-sensor-would-read = max(0, M - H). Miss = that minus the sensor reading. Flooded = 2 in or more, as before.
Test: October has been read three ways and is reported only. The verdict is on the 10 August rows, none scored this
way: the low-point score becomes the official score if wet/dry is right at 7 or more of 10 and its median miss is not
above A4's on the same rows. If it fails, A4 stays and the datum is a documented caveat.
If it passes, every earlier verdict (RS, CB, real basins) is rescored and restated, whichever way it goes.

### A7 (11 Dec 2026, ~10:00 AM ET): the second storm, and why the model is stiff. Rules before the CPU checks

Probe 4 (storm 2026-08-20, RS setup): 9 of 10 runs valid, Ocean Pkwy pending (rerun from saved rain). Official A4
score: wet/dry right at 3 of 9, median miss 3.5 in. A5 question (does each miss repeat): the residual keeps its sign
at 6 of the 6 common sensors in, so site-fixed by the compressor thread's declared test. The larger fact: the MODEL
barely changes between storms (under 1 in at 7 of 9 sites) while sensors swing (133rd 0 to 13.0, Utica 5.0 to 0).
Rows: project files flood-pluvial/two-storms-rows.csv; chart 07-two-storms-10-sensors.png.
Compressor thread's scored tests (gridzip-lab PR 61): dips at spill level in both storms at 5 of 9 (needed 6: not
met); flooded storm has the higher peak rain at 4 of 6 (needed 6 of 7: not met). Post hoc, family chance about 0.05:
the change in sensor depth follows the change in peak 5-minute rain (rank correlation +0.74); sensors move about
0.19 in per mm/h, the model 0.05. The model is too stiff: depth is set by ground shape and barely answers rain.

Inputs-first checks, CPU, no keep or drop, expected answers written now:
- **R1, Linden, October storm, rain x0.5 and x1.5 on the CPU catchment replay** (it matched the GPU run: 11.6 vs
  11.4 in). If the sensor-cell depth at x0.5 stays within 1 in of x1.0, the dip is oversupplied at any intensity and
  the lever is what reaches the dip (upstream interception, roof and yard routing); if it falls 3 in or more, the
  model does answer rain there and stiffness is a brim effect only above some rain. My expectation: stays within 1 in.
- **R2, Wallabout, August:** the dip got 5 m3 where the sensor read 9.6 in. Map the catchment to the sensor's dip and
  where the street flow goes instead. Expectation: the flow path bypasses the sensor's corner on the 2 m grid.
- **R3, 133rd St:** check the sensor's own record (0 in October, 13.0 in August, first-wet time, shape of the rise)
  before treating it as model error. Expectation: none written; this is a data check.

### A5.4 (11 Dec 2026, ~10:20 AM ET): which zeros are measured. Written after learning which sites lack records

FloodNet's open data (NYC Open Data aq7i-eu5q) lists flood EVENTS only; a sensor with no event in a storm reads 0
here whether it was dry or not working. 133rd St logged nothing from 13 Aug 2025 to 12 Mar 2026 (the whole October
storm); E 108th has logged no flood since installed (May 2024), W 125th none since Feb 2025, Linden's first was May
2026 (installed Sept 2025), Gun Hill none Aug 2025 to July 2026. Neither open dataset gives uptime (kb2e-tjy3 has
install and removal dates only), so nothing new is fetched.

Rule, applied the same way to every row of both storms, and decided on data availability only (not on the model):
a sensor "0" is **confirmed** only if that sensor logged at least one flood event within 90 days before AND within
90 days after the storm. Rows with an unconfirmed 0 stay in the official tables but every summary is also given
over confirmed rows only. Wet readings are always kept. No earlier verdict is changed by this; it is a disclosed
sensitivity. This is written after the device listed which sites lack events, so it is labelled as such.

### A8 (11 Dec 2026, ~10:30 AM ET, before any run): Wallabout inlet capacity

R2 showed Wallabout's water reaches the sensor's dip and the model's three dip grates take it easily in August (881 m3,
none full, 154 L/s peak; no surcharge) while the sensor read 9.6 in. Lead: the street's real inlets take far less than
the model's nominal grates (clogging, debris, a full combined sewer). Existing knob, no source edit: the calibration
clogging fraction `clog` (share of every grate's opening blocked; app calClog), which applies to all grates in the box.

Runs (Wallabout, RS setup, saved rain, guard on), three GPU runs about 13 min each:
- **W0: October 2025 with RS** (so the between-storm comparison uses one setup; October so far is the base setup).
- **W1: August, clog 0.5** (half capacity). Compressor forecast (gridzip-lab 2edec3f): A4 1.4 -> about 1.8 in (1.4 to
  3.5), 15 % chance of a 1 in gain. A weak test by its own reading: half capacity still exceeds the August peak supply.
- **W2: August, clog 0.75** (a quarter). Compressor forecast: about 4 in fall in the miss (range 1 to 8).
Reading, fixed now: if W2 brings the A4 depth within 3 in of the sensor (9.6) and W1 does not, "effective inlet capacity
is about a quarter of nominal at this site" is a lead, to be tested next on October (W0's storm) at the same clog with
no refit, and then at one site where the model is already too deep (where clogging must make it worse) before any
wider use. If W2 moves the depth less than 2 in, inlet capacity is not the lever here. One site: no keep or drop.
Combined-sewer tailwater (full sewer at the dip's outlet) is the other half of this lead; not run until W1/W2 are read.

### Exposure log (11 Dec 2026, ~10:45 AM ET): held-out readings seen at one sensor

While checking 133rd St's record for A7 R3, the device printed that sensor's whole FloodNet event history, which
showed its depths on the TEST storms of 20 May and 23 Aug 2026 and the SEALED storms of 18 Jul and 12 Nov 2026. It
also showed that Linden, Utica and Ocean Pkwy logged a flood on 20 May 2026 (no depths). Nothing was saved or used,
and no depth was passed on; one message mentioned Linden's first logged flood was in May 2026.
Decision, before any exam: **133rd St is removed from the exams of all four of those storms**, and **Linden, Utica and
Ocean Pkwy are removed from the 20 May 2026 exam**. Every exam report states this. From now on any look at a sensor's
history is filtered to DEV storms (30 Oct 2025, 20 Aug 2026) before it is printed.

A5.4 result (disclosed sensitivity, no score changed): only 1 of the 10 zeros is confirmed (51st Ave, August). The rule
cannot confirm any October zero, because none of the 10 sensors logged a flood in the 90 days after that storm,
including the five that were clearly working during it; so for October it says nothing about broken sensors. The
low-point score beats A4 on the confirmed rows too, on 5 and 6 rows only.

A8 amendment (11 Dec 2026, ~11:00 AM ET, before W0 to W2 run): the app's clogging input stops at 0.70 and silently turns
0.75 into 0.70 (checked in a browser on THE-COW). W2 therefore runs clog 0.5 with the street grate halved (opening
0.1 m2, weir 1 m, from 0.2 and 2): a quarter of nominal capacity, equal to clog 0.75 in the model's grate formula at
every depth checked (three dip grates together, pipe not full: 13 / 37 / 75 / 195 L/s at 1.0 / 2.0 / 3.1 / 9.4 in of
water, against 53 / 149 / 301 / 781 nominal; August's peak intake was 154 L/s). W2's summary shows clog 0.5 and the
halved grate. Forecast and reading rule unchanged. Separate note: a silent clamp on an input is worth a visible
warning in the app (not changed here).

### A9 (11 Dec 2026, ~11:30 AM ET): reorder after an outside review. Separate input, structure and calibration error

An outside review (Kyle, 11 Dec) said the misses mix three kinds of error and that tuning one hides another. Checked
against the code: the synthetic network is an unknown (NYC publishes basins and outfalls, not pipes); `coarsen` sets a
2 m cell to the mean of its open 1 m cells, so gutters, kerbs and crowns are averaged away (F22 already found street
detail survives only at 1 m); the rain area-shape fallback in `shapeHour` applies only to radar pixels with bad frames,
but a ~1 km pixel against a point sensor still smooths bursts. So, before any calibration knob:
- **A8 (Wallabout clogging) is HELD**; W0 to W2 are not run until the steps below are read.
- **Step 1, rain QA (CPU):** peak 5/10/15/30-minute rain from the model's cells at each sensor against NOAA 1-minute
  airport gauges (LGA, JFK, Central Park) for both storms, plus each run's count of pixel-hours on the fallback shape.
  Reading: if the model's peak 15-minute rain at the sensors is under 0.7 of the nearest 1-minute gauge's in most
  rows, rain input is a named error and is fixed before anything else.
- **Step 2, drains A/B/C (GPU, storm 2026-08-20, all 10 sensors):** A = drains off, B = synthetic (probe 4, done),
  C = city basin positions on the synthetic pipes. Reading: the spread A to B bounds what any drain model can do at a
  sensor; C against B is what basin position alone does. Sensors where A, B and C differ by under 1 in are
  terrain-and-rain controlled and are not used to judge drain changes.
- **Step 3, resolution (GPU):** B at 1 m solver (the app's existing option) at Linden, Utica, E 108th, August. Reading:
  a change of 2 in or more at the sensor means 2 m is a structural error at that site and street hydraulics come
  before drains there.
- **Scoring for every run from now on:** hit rate, false alarm rate, critical success index, depth bias, timing of
  first wet (model vs sensor), plus A4 and low-point depths; zeros flagged as confirmed or not (A5.4).
Forecasts for steps 2 and 3 come from the compressor thread before the runs.

A9 amendment (11 Dec 2026, ~11:45 AM ET, before any A9 run): compressor forecasts on record (gridzip-lab 6b13090).
Set A (drains off) also sends roof water to the ground, since there is no sewer to take it: A against B measures drains
and roof routing together, and is read that way. Set C runs at all 10 sensors (the queued Gun Hill / E 108th basin runs
are the October storm). C adds city grates within 60 m at every sensor (B -> C: 3->8, 7->9, 5->12, 7->15, 3->10, 5->11,
3->10, 6->9, 2->3, 2->7), so it is expected to lower depth where the model is already too shallow as well.
Rain QA, model side (no gauges yet): fallback shapes are at most 11 % of wet pixel-hours in October and almost none in
August; no missing frames except Ocean's known one. Timing: wherever model and sensor both pass 2 in, the model is
wet first (3 to 57 minutes early; Linden and Gun Hill about 50 minutes early in August).

### A5.3 result (11 Dec 2026, 2:05 PM ET, after the Ocean Pkwy rerun)

Ocean Pkwy, 20 Aug 2026 (clean, 764 s, MRMS Pass 2, 44.4 mm; only the one known missing frame, 03:24Z 21 Aug, timing only): sensor 0 (not confirmed), A4 2.96 in, street 0.00, low-point 2.03 in (deepest road cell within 15 m 8.01 in minus H 5.98). The low-point score needed less than 8.0 in there; it missed by 0.01 in. The rule is applied as written.

Verdict over the 10 August rows: **not official**. Wet/dry 6 of 10 (needs 7): fail. Median miss 2.23 in vs A4's 3.34: pass. Earlier verdicts are not rescored. Low-point stays a reported second score: August hit rate 0.60 / false-alarm rate 0.40 / CSI 0.43 / bias +0.24 in, against A4 at 0.60 / 1.00 / 0.30 / +1.45 in; both storms, CSI 0.43 vs 0.32.

### A10: where do inlets come from in a city with no inlet map? (11 Dec 2026, 2:25 PM ET, CPU only, written before any numbers)

Kyle shared three ideas: vision-detected inlets, a physics-guided GNN, and BUSN graph rules (Chegini & Li 2022, HESS 26:4279). Here is where each stands:
- BUSN derives pipe topology from streets, DEM and land cover (59-76 % of real pipe length matched in 4 cities). It **does not place inlets**. Our evidence says inlet *positions and capture* set the depth (Linden: real positions carry 6.3 of 6.5 in; probe 1: pipe size by design era changed nothing). So BUSN is not tested now. Its sizing rules are an idea for the surcharging sites (Utica, Bell, Ocean) later.
- The GNN is parked until after launch: it needs training data we don't have outside NYC.
- Inlet *positions* without a city map are the lever, so A10 compares position sources against the NYC DEP catch-basin map (2w2g-fk3i, used as test truth only) at the 10 DEV sensors:
  1. **assumed**: today's synthNetwork grates (street vertices);
  2. **rule**: grates at every 2 m-grid sag (local low along the street centreline, filled-dip spill points) plus corners, at about 1.8x today's density (`grate placement rule` idea, needs no data);
  3. **mapillary**: `object--catch-basin` detections (Mapillary API; 9 Dec coverage was 0-50 per 600 m box);
  4. **union** of rule and mapillary.
- Scores per source and sensor: recall = share of real basins within 100 m that have a placed inlet within 8 m; precision = share of placed inlets with a real basin within 8 m; and the height of the nearest inlet above the dip low point, against the real one (A6 step 1's measure, read on the 2 m cells).
- **Pass rule (one line):** a source is worth a GPU arm in the next drain probe if its median recall across the 10 sensors is >= 0.5 AND at >= 6 of 10 sensors its in-dip inlet is within 2 in of the real one's height. Aerial-photo detection waits: at 6 in imagery a grate is about 4 x 6 pixels (9 Dec drain brief), and image licences must allow commercial use (no Google imagery).
- Expectation written first: rule recall 0.4-0.6, mapillary 0.1-0.3 (patchy), union about 0.5-0.65; rule passes the height test at more sites than mapillary.

### A10 result (11 Dec 2026, ~2:50 PM ET, CPU, no network; THE-COW diag/a10/: a10-scores.csv, a10-maps.png, a10.py, METHOD.md)

| Source | median recall | median precision | in-dip height within 2 in | pass |
|---|---|---|---|---|
| assumed (today) | 0.58 | 0.53 | 6 of 10 | yes (only set to clear the bar, on the median) |
| rule (sags, dip lows, corners) | 0.40 | 0.38 | 7 of 10 | no (recall) |
| mapillary (9 Dec saved files) | 0.00 | 0.50 | 1 of 10 | no |
| union | 0.40 | 0.38 | 7 of 10 | no (recall) |

Neither new source earns a GPU arm. Against the expectations: rule at the floor of its range, Mapillary below it (14 catch-basin detections within 100 m of all 10 sensors; 6 sensors have none; mostly manholes there). Today's grates miss badly exactly where the model misses (recall Linden 0.08, W125 0.08, E108 0.17, Gun Hill 0). Reading: the rule finds the right heights but the wrong places. NYC basins sit at kerbs near corners, in groups; the centreline points don't reach them. Choices fixed before scoring (METHOD.md): no inlet in the dip in both truth and source = height match; snap to the lowest street 2 m cell within 2 m; rule capped at 1.8x today's count. An after-the-fact network-streets-only variant (recall 0.38, heights 7 of 10) is disclosed and not part of the verdict.
Next idea (not run): kerb-corner groups (inlets at the kerbs of each corner). Score it on NYC blocks AWAY from the 10 DEV sensors (a random draw of DEP-mapped blocks, seed fixed first) so the rule isn't tuned to its own test.

### A10.1: kerb-corner groups, scored away from the DEV sensors (11 Dec 2026, ~2:55 PM ET, CPU, written before running)

Rule "corner": at every street intersection (an OSM street-network node of degree >= 3), place one inlet on each kerb line entering it, 6 m back from the kerb-line crossing, on the uphill side of the crossing's lowest kerb point (the side water flows from). Add one inlet at each 2 m-grid sag along a kerb line more than 40 m from any corner. Snap each inlet to the lowest street 2 m cell within 2 m. No cap on the count; the count ratio to real basins is reported.
Test set: 30 boxes of 200 m x 200 m drawn with seed 41 from NYC DEP-mapped street area in the five boroughs, each box centre at least 500 m from all 10 DEV sensors and all 4 held-out exam sensors' listed points. Ground: the same 3DEP source the model uses (1 m resampled to 2 m).
Scores per box: recall and precision within 8 m (as in A10), and the count ratio. Pass (one line): median recall >= 0.6 AND median precision >= 0.4 across the 30 boxes, AND it beats "assumed" on recall at >= 20 of 30 boxes. If it passes, it is a candidate drain source for cities with no inlet map, and its first model test is a GPU arm at the 4 sensors where today's grates miss (Linden, W 125th, E 108th, Gun Hill), forecast first.
Expectation: recall 0.55-0.75, precision 0.35-0.55, count ratio 1.0-1.5.

### A6.6 step 1 result (11 Dec 2026, ~2:30 PM ET; October, real basins on RS pipes; THE-COW diag/b5-rows.json)

Both runs are valid (rain 55.11 / 48.57 mm, same as RS; real basins 68 / 92 in the boxes). The A4 sensor peak went RS -> real basins: Gun Hill 5.12 -> 4.57 in (forecast 3.0, range 1 to 4.8), E 108th 2.52 -> 2.13 in (forecast 1.5, range 0.3 to 2.5). Both sensors read 0, unconfirmed. By A6.6's rule (written first, scored on the official A4 because A5.3 did not become official), neither fell >= 1 in, so real basins are **not** shown to be the right input for the dry-sensor sites. Gun Hill's fall (0.55 in) is not under the 0.5 in stop line. Both landed in the upper part of their forecast ranges. The remaining A6.6 sites are covered by A9 set C (all 10, August).
Note for set C: at E 108th the two nearest city basins (13.5 and 16 m) took 0 and 7 m³, yet the street got shallower. Unchecked reading: the city basins sit where the water does not collect, and water leaves by another route.

### A10.2: a published kerb-line rule as a second arm on A10.1's 30 boxes (11 Dec 2026, ~2:45 PM ET, written before A10.1's scores are seen)

Rule "kerbline" follows Bertsch, Glenis and Kilsby (2017, Water 9:925, opened): take the road polygons (OSM highway areas or carriageway buffered by OSM width/lanes), dissolve them, and draw a reference line 0.25 m inside the road edge. Place inlets every 20 m along it (their adapted spacing), and move each to the lowest 2 m street cell within 4.5 m. Add 2 inlets in each filled-dip ponding area deeper than 5 cm that has none within 10 m. Their 50 m-to-pipe filter is dropped (our pipes are synthetic).
Scored exactly as A10.1 (same 30 boxes, seed 41, same metrics). Pass line: same as A10.1. Expectation: recall 0.6-0.8 (dense), precision 0.25-0.45, count ratio 1.3-2.0. If both rules pass, the one with the higher median CSI (hit / (hit + miss + false), within 8 m) goes forward.
Reading list check (Kyle's, from an outside AI): opened and real = Bertsch et al. 2017; SWMManywhere (Dobson et al., EMS 186:106358, 2025: manhole locations, outfalls and the street network are the most sensitive parameters); Swiss Territorial Data Lab proj-streetview (manholes on street panoramas, YOLO about 93 % precision / 92 % recall; manholes only, not grates). "SSDGen (JFRM 2026)" was not found by search: unverified, not used.

### A10.1 / A10.2 result (11 Dec 2026, ~3:45 PM ET, all 30 boxes; THE-COW diag/a10/a10_1-scores.csv, a10_1-maps.png, METHOD-a10_1.md written before scoring)

USGS 3DEP returned 502 (an outage) on box 23. One retry per remaining box at 20:30Z was allowed and got all 7 (21 requests, all 200).

| 30 boxes, medians | assumed | corner | kerbline (Bertsch 2017) |
|---|---|---|---|
| recall within 8 m | 0.31 | **0.63** | 0.90 |
| precision within 8 m | 0.30 | **0.42** | 0.15 |
| placed per real basin | 0.70 | 1.26 | 5.5 |
| CSI | 0.18 | **0.35** | 0.16 |
| boxes beating assumed on recall | | 26 of 30 | 30 of 30 |

**Corner: PASS** (recall >= 0.6, precision >= 0.4, >= 20 of 30), by thin margins (0.03, 0.02), so it is called a pass, not a big win. All three numbers sit inside the expectation written first. **Kerbline: FAIL** on precision (0.15); its expectation of 0.25-0.45 did not hold here. Corner becomes the candidate inlet source for cities with no inlet map. Its first model test (GPU at Linden, W 125th, E 108th, Gun Hill, forecast first) is held under Kyle's 11 Dec "lighter testing" call. In NYC, real DEP basins are the default (FloodSim PR 67).

### A11: CPU sandbox, three inlet sets on the dip-catchment replay (11 Dec 2026, ~3:40 PM ET, written before running)

Kyle's semi-restart (11 Dec 3:34 PM ET): light tests first, GPU only after a CPU signal, at 2-3 sites picked for the problem. A9 is held after its first job (Linden drains-off).
Sandbox: the CPU dip-catchment replay used for R1 (October storm, open rim). Three sites: Linden (too deep), Wallabout and Bell (too dry). Three inlet sets on the same synthetic pipes: assumed (today's), corner (A10.1's rule), real (NYC DEP basins). Outputs: sensor-cell peak, deepest street cell within 15 m (M15), grate intake totals, the nearest grate's fullness.
Expected first (sensor peak, in; sensor reading in brackets): Linden assumed 12.2 (0), real about 6 (S1 on GPU gave 5.2, and the replay ran about 0.6 in high), corner 7-10. Wallabout assumed about 4 (18.1), real 2-4, corner 2-5: no inlet set makes it wet enough, because its fault is capacity (A8), not position. Bell assumed about 7 (11.1), real 6-7, corner 5-8.
Pass line (one line): corner earns the small GPU set (Linden, Wallabout, Bell) if at Linden it removes >= 50 % of the assumed-to-real fall AND at neither too-dry site does it move the model more than 1 in further from the sensor than assumed. If real moves Linden >= 3 in on the CPU but corner doesn't, the GPU set runs real only, and the corner rule goes back to the drawing board for dips.

### PAUSE (11 Dec 2026, 3:45 PM ET, Kyle: pause everything except fire; research pipeline rules to be rewritten)

State at pause:
- **A9:** held after job 1 (Linden drains-off, August: A4 22.5 in against 12.2 with drains, sensor 2.7; compressor forecast 13.5 missed by 9 in). 16 builds kept, nothing queued, resume line commented out.
- **A10.1:** corner rule passes on 30 boxes. It is not built into FloodSim.
- **A11:** CPU sandbox written but not run.
- **Tier 3 step 0** (Mapillary coverage): stopped partway, and the partial result is marked as such.
- **FloodSim PR 67** (NYC real basins on by default, plus `?utilities=none`) is open and its check is green.
- No ponding job is running on THE-COW.
- **Correction:** tier 3 step 0 had already finished all 2,000 basins before the pause (3:44 PM ET). Result: **FAIL**. Covered (a photo within 15 m facing the basin, or a panorama): Manhattan 68 %, Brooklyn 39 %, Queens 36 %, Bronx 24 %, Staten Island 22 %; citywide 38 %, against a pass needing 50 % and >= 40 % in every borough. Seen by 2+ images 31 %, from 2+ capture sequences 22 %. Most images are from 2018-21; about a third of covered basins have a 2022+ image. A street-photo detector is not worth training citywide on Mapillary coverage; Manhattan alone might support one. THE-COW diag/a10/tier3-coverage.csv/.png.

### Cycle 4 pointer (16 Dec 2026)
The sections above (A5.3 to A11 and the 11 Dec pause state) were on branch claude/ponding-stiffness-179700082431200 and
had no PR; they are folded in unchanged. Since 11 Dec the record lives in `experiments/` (EXP-201 to 214) and the pluvial
section of `STATUS.md`; this file is kept as history.
