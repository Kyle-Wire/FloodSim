# EXP-2026-520 independent verifier: Beach 35 St, 30 Oct 2025, CB (rain + tide) vs TB (tide only)

Verifier: fresh subagent, CPU only, saved files only. No GPU job run, nothing outside this folder written or changed, no internet.
Scripts: `vscore_step1.py` (step 1), `vscore.py` (steps 2-4). Numbers: `res.json`. Series: `a5_series.csv`, `O157X_CB.csv`, `O157X_TB.csv`. Chart: `exp520-chart.png`.

## Overall verdict

**(b) FAILS, so by the proposal's rule rain-on-tide coupling adds no skill at this box.** CB peak misses by +4.61 in. TB misses by +3.74 in. The line needed |CB miss| <= 2.74 in, so CB is 0.87 in *worse* than TB, not 1.0 in better.
(d) also fails, with combined balance -0.26 % (CB) and -0.17 % (TB). That is a books fault, so hand it to Core. (b) failed as well, so the rule's "no verdict" branch does not apply. The (b) result is not near the line: it misses by 1.87 in, while the books residual is about 1,300 m³ in a 495,000 m³ box. Both runs overshoot the logged peak even with tide only. The question this experiment can still answer ("is CB closer than TB?") gets a clear "no".

| Item | Figure | Result |
|---|---|---|
| (a) CB onset within ±20 min of logged | CB 18:39:02Z vs logged 18:59Z = −19.97 min (TB 18:42:20Z, −16.7 min) | PASS (by 2 s; fragile) |
| (b) \|CB miss\| <= \|TB miss\| − 1.0 in | \|+4.61\| vs \|+3.74\| − 1.0 = 2.74 | **FAIL** |
| (c) off-site free-outlet loss < 5 % of tide inflow | 0 m³ in both (0 free off-site outlets), so 0 % | PASS |
| (d) combined balance \|raw\| <= 0.1 % both runs | CB −0.260 %, TB −0.166 % | **FAIL** |
| (e) I = CB − TB at sensor >= −0.2 in | +0.87 in (peak to peak) | PASS |

GPU: CB 1,268 s (0.35 h) and TB 1,205 s (0.33 h). Both finished. Neither reached the 0.5 h stop.

## Order of work

I computed step 1 (both A5 series, onsets and peaks) and wrote it to `res.json` and `a5_series.csv` before I opened EXP-2026-513.
Disclosure: I opened EXP-513 as a whole file (47 lines). That means I also saw the other rows of its table (other dates at this sensor). I used only the 30 Oct 2025 row. I read no FloodNet feed.

## Identity

- Both summaries give commit e0054b544831.
- The as-run `network.inp` is identical in CB and TB (sha256 ef3da97e...ca41). Against build B (raw/CB520-A6.inp and TB520-A6.inp, both fe923cc1...c76) it differs only in the TITLE line, END_DATE/END_TIME and the junction initial depths (tide-started pipes), so the topology and sizes are build B. The as-run TITLE reads "FloodSim synthetic network (data tier 2)", which is a label only.
- Utility data: 472 inlets (hash faec1a20) and 12 outfalls (hash 31651a87), the same as T0. The drainage line in summary says 446 real NYC DEP inlets on synthetic pipes, 36 outfalls.
- Settings as proposed: stageNet, outfallCity, outfallReach 75, shoreLow −0.5, stageEdge off, Inwood 01311850, histDry true (TB) / false (CB).

## Step 1: A5 read (method)

- For each watch record, I took the 19 single 2 m cells within 5 m of the sensor (points c352_361 ... c355_364). A cell is wet when depth > 0, and A5 = max(0, median WSE of the wet cells − 1.212 m) / 0.0254 in. If no cell is wet, A5 = 0.
- Open vs building: the file does not mark buildings. In FloodSim a solver cell that is more than half building is a wall (`src/terrain.js coarsen`, mask 0) and never wets, so "wet" already means "open". The run's buildings.json is `[]`. All 19 cells were wet at some time, with grounds of 1.189 to 1.322 m, so none is a wall.
- Time: UTC = summary.storm.startUTC (2025-10-30 04:14:00Z) + watch_points t (s). I checked this with summary.tide.pts: its peak 1.591 m at t = 56,400 s falls at 19:54Z, which matches the gauge record (storm.waterLevel) peak time of 19:54Z.
- Records come about every 60 s (median), with gaps: up to 1,255 s early in CB and 1,119 s in TB, both well before onset. Onset and peak use the records at their own times. The CSV is binned to UTC minutes (max of the records in the minute; blank where a minute has no record).

| | CB | TB |
|---|---|---|
| Onset (first A5 >= 2 in) | 18:39:02Z | 18:42:20Z |
| Peak A5 | 15.28 in at 19:58:00Z (median WSE 1.600 m, 19 cells wet) | 14.41 in at 20:01:16Z (WSE 1.578 m) |

The run window was 04:14Z 30 Oct to 04:54Z 31 Oct (88,800 s). That is the rain-led window, not the 07:54Z to 01:54Z window A2 expected. I note this for the record. It does not affect the scoring.

## Step 2: logged values and pass line

- **Logged, from EXP-513's 30 Oct 2025 row:** flood start 18:59, logged peak 10.67 in. The row gives no peak time.
- **Time basis is UTC.** The column header reads "Flood start (UTC)". The same row gives Inwood HW 1.591 m at 20:00, which matches the gauge peak at 19:54Z; in EDT (UTC−4) it would have been 15:54. The proposal also writes the event in Z.
- (a) CB −19.97 min passes. Binned to the minute it is exactly −20 min, still inside. If FloodNet's 18:59 is a truncated time (for example 18:59:30), CB would sit just outside. FloodNet's flood-start threshold is not necessarily 2 in either. CB's A5 already sits at about 1.5 in from 18:00Z (rain ponding), so its onset depends on the threshold. TB's onset (−16.7 min) is the robust one.
- (b) CB miss +4.61 in, TB miss +3.74 in. CB is further from the log. Both overshoot because the modelled street water near the sensor follows the bay level (TB 1.578 m against a tide peak of 1.591 m). The logged 10.67 in corresponds to about 1.483 m.
- (c) Fields used: `coupling.offsite` (n 0, outM3 0) and `books.outletsOffsite` (0) in both runs.
  - Tide inflow = net edge inflow (−`results.surfaceMass.outflow`) + `coupling.stageBackflowM3`: CB 4,636 + 1,231 = 5,867 m³ and TB 25,496 + 3,287 = 28,783 m³. Both runs also start with 420,418 m³ of tidal water (`books.initial`).
  - Loss is 0 %, PASS whatever the denominator.
  - Side figure: the off-site outfalls in this build are gated NORMAL outfalls (32 of 36 flagged offsite). They discharged CB 19,103 m³ (mostly rain) and TB 297 m³ (1.0 % of TB's tide inflow).
- (d) `results.network.combinedRel` is a fraction (map.js line 3140 prints it ×100). At map.js line 2473 it is computed as (initial + rain + roof-to-sewer + inflow + stageIn + underdrain − offsite − infil − edge outflow − SWMM outfalls net of latOut and outfallReturned − surface volume − final pipe storage) / (initial + rain + inflow + stageIn + edge inflow).
  - It is the raw figure, with no correction. I reproduced it from `books`: CB residual −1,286 m³ / 495,395 m³, TB −748 m³ / 450,512 m³.
  - Result: CB −0.260 % and TB −0.166 %, both above 0.1 %, so FAIL.
  - Diagnosis: the combined residual equals SWMM's own routing continuity error almost exactly. SWMM reports −3.969 % = −1,286 m³ (CB) and −10.403 % = −752 m³ (TB), meaning the network makes water. The surface books close (rel 6e−6 and −9e−6).
  - Against the inflows excluding the starting water, the residual is −1.7 % (CB) and −2.6 % (TB). The denominator includes the 420k m³ of starting tidal water, which flatters the figure.
  - The largest node errors are CB J326, J325, J271 (two of them gutter points flagged in A3) and TB J162, J157 (46 %; J157 is O157X's manhole).
  - Printed: stageBackflowGrossM3 CB 1,232 / TB 3,287; stageNettedM3 CB 0.3 / TB 0.4; multiPipeReturns 0 / 0.
- (e) I at the peak = +0.87 in, PASS. There is no logged peak time, so I could not give I at that time. Instead: I at Inwood HW (20:00Z) = +1.02 in, at CB's peak time = +1.26 in, at the logged onset = +0.08 in.

## Step 3: printed items (no role in the line)

**A3 grate share.** Exchange = volume + backVol + retVol per inlet (retVol is 0 everywhere). "Near" is measured from the inlet `ll` to the sensor. Nearest grates are J225 at 5.6 m and 6.1 m, J215 at 18 m and J216 at 30.4 m and 44.3 m; J303 is at 63.8 m.

| | 50 m | 100 m | 200 m |
|---|---|---|---|
| CB (J216 + J303) share | 5.9 % (52 of 885 m³) | 6.2 % (131 of 2,110 m³) | 2.2 % |
| TB (J216 + J303) share | 2.7 % | 1.5 % (22 of 1,444 m³) | 0.7 % |

Both runs are well under 50 %, so the label is **not grate-placement-sensitive**. On intake only (volume alone) the 100 m shares are 8.0 % (CB) and 1.3 % (TB).

**A5 flap gate O157X** (C315 J157 → O157X; O157X is the 3rd outfall in hgl.outfalls, offsite, gated).

CB:
- Gate open (inflow > 0) for 22.5 % of the 10 s rows, 5.6 h in total. The long openings are 04:22-04:40Z, then almost continuously from 20:16Z to 01:49Z, after the peak.
- It discharged 540 m³ (SWMM rpt 0.540 ML). Peak flow was 0.149 m³/s at 21:14Z.
- J157 max head was 1.512 m at 19:52Z. Its ground is 2.16 m and it is 462 m from the sensor. The SWMM rpt agrees (1.51 m at 15:38 model time) and shows 10.5 h surcharged above the crown.

TB:
- The gate was in effect shut all run: 0.005 m³ in total.
- J157 max head was −0.85 m, so the outlet pipe did not fill from the stage here. O157X's own max head was 1.591 m in both runs, which is the tide.

Comparison with TB street level near the sensor (median wet WSE):
- At J157's CB time of max (19:52Z), TB's street was at 1.533 m, above the 1.512 m manhole head. TB's street maximum was 1.578 m.
- TB's street stands at or above 1.512 m for only about 25 min. The rest of the time it is lower (dry ground there is 1.19 to 1.32 m). With only maxHead and tMax saved (no head time series in hgl.json), I cannot exclude J157 standing above TB's street level at some other time. **For CB the test is inconclusive. The label "flap-gate fault may apply" cannot be ruled out, and I do not apply it on this evidence.**
- For TB the test is conclusive: J157 never exceeded −0.85 m, below any street level, so no flap-gate fault applies in TB.

**Stage-edge distance.** The nearest stage-edge cell is coarse (I 250, J 0), on the north edge (Jamaica Bay side), **753 m** from the sensor. I recomputed 753.1 m from the cell centre.
- The domain is 1,208 m × 1,080 m. The sensor sits 725 m from the north edge, 355 m from the south edge, 708 m from the west edge and 500 m from the east edge. The edge holds 362 stage cells (summary.tide.edgeCells 362).
- The distance is plausible, since it must be at least 725 m. No south (ocean-side) edge cells are stage cells. I did not check why.

## Step 4: chart

`exp520-chart.png` has two stacked panels on one UTC time axis.
- Top panel: A5 for CB and TB (modelled), with the logged onset (marker at 2 in) and the logged peak (dashed line, since its time is not logged), both labelled "observed, FloodNet via EXP-513".
- Bottom panel: the Inwood tide from summary.tide.pts (observed, USGS 01311850, m NAVD88) and the 1.212 m lidar line.
- I used stacked panels rather than a twin y-axis on one plot, so that each scale reads alone. If a literal twin axis is needed, it is a two-line change in vscore.py.

## Caveats

1. The onset pass in (a) has a 2 s margin and depends on FloodNet's start threshold and on how its time is rounded. The (a) result is weak either way. It does not change the verdict, which rests on (b).
2. Both runs overshoot the logged peak by about 4 in with near-bathtub street water. The proposal's own caveat holds: there is no tide-gate field in open data, so if ROC-651 is gated in reality, TB's street wetting may be an artefact. A miss common to both runs mostly cancels in (b), but not completely.
3. (d) fails because of SWMM routing continuity (−4.0 % and −10.4 %), not stage netting (netted 0.3 to 0.4 m³). This is for Core. A 1,300 m³ network error could, in principle, shift local heads. I can't tell from saved files how much of CB's +0.87 in it explains.
4. "Box tide inflow" for (c) uses net edge flow, because gross edge inflow is not saved. This is irrelevant here, because the loss is 0.
5. CB's A5 baseline of about 0.4 to 1.5 in before the tide comes from rain ponding on the low cells (c352_361 and c353_361, ground about 1.19 m). After about 20:40Z, both runs hold about 1.5 in because of water trapped in those cells: the median runs over the few wet cells.
6. The J157 test uses maxHead only (see above).

**Confidence: 80/100.** The verdict, (b) and (d) are robust: the margins are large and I recomputed the figures from the books. (a) is fragile, and the flap-gate item is inconclusive for CB.
