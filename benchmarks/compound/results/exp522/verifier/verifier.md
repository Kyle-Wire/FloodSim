# EXP-2026-522 independent verifier: Beach 35 St, 30 Oct 2025, TB/CB rerun with startStage on

Verifier: fresh subagent. I used the CPU only and saved files only. I ran no GPU job, wrote nothing outside this folder, made no git edits and used no internet. I read no FloodNet data: the logged onset (18:59Z) and peak (10.67 in) come from EXP-520's verifier `res.json` (`step2_4.logged`).
Script: `vscore522.py` (all steps). Outputs: `res.json` (every number), `a5_series.csv` (A5 per UTC minute, four runs), `O157X_<run>.csv` (gate flow series), `exp522-chart.png`, `run.log` (console digest).

## Verdict

**FAIL. TB522 SWMM continuity is +4.613 %, outside ±2 %.** By the pass line in section 4, startStage does not close the coupled books here. Do not adopt it. Hand it to Core with the per-outfall start volumes below.

| Run | SWMM continuity (summary = rpt) | Within ±2 %? | Combined balance (raw) | \|raw\| <= 0.1 %? | Run |
|---|---|---|---|---|---|
| TB522 | **+4.613 %** (+386 m³) | **no** | +0.0864 % (+390 m³ / 451,652 m³) | yes | **FAIL** |
| CB522 | −0.440 % (−148 m³) | yes | −0.0294 % (−146 m³ / 496,534 m³) | yes | PASS |
| TB520 (off, for reference) | −10.403 % | no | −0.166 % | no | — |
| CB520 (off, for reference) | −3.969 % | no | −0.260 % | no | — |

The proposal's prediction ("TB −10.4 % → within ±2 %") failed. TB overshot to the other sign. CB's prediction held. Both combined balances now meet 0.1 %. (The proposal says combined <= 0.1 % "as 520", but 520 did not meet it: −0.166 % and −0.260 %.)

GPU wall time: TB522 884 s (0.25 h) and CB522 1,085 s (0.30 h), 0.55 h in total. Both runs are under the 0.5 h per-run stop and the 1.0 h cap. CB was allowed to run because TB was within ±5 % (4.61 %).

## Step 1: identity

- **startStage.** `settings.inputs.startStage` is `true` in TB522 and CB522. In TB520 and CB520 the key is absent, which means off (it is off by default; `app/map.js:2095` in the 522 checkout passes `outfallStages` only when the box is checked).
  - The 522 summaries contain no other mention of startStage. The `drainage` string does not name it, and there is no `drainage.startStage` key. The proposal's gate wording ("summary names `drainage.startStage: true`") is therefore not literally met in summary.json. `raw/TB522-A6-build.json` does carry `"startStage": true`.
  - The forcing part `drainage` hash changed from 77753726 (520) to 5f69264e (522), and so did `commit`. The other forcing parts are unchanged.
- **Settings.** Against TB520, the only `settings.inputs` differences are `startStage` (522) and `histDry` (false in the CB runs).
- **Commit.** f5001d256000 in both 522 runs and e0054b544831 in both 520 runs. The checkout `FloodSim-chk522` HEAD is f5001d256000e43.
- **.inp.** The as-run `network.inp` is **byte-identical in all four runs** (sha256 ef3da97e…ca41). diff 522 vs 520 gives 0 changed lines, so not even the start state, title or dates differ.
  - startStage leaves no trace in the .inp. It sets outfall heads through the SWMM API between open and start (`src/swmm.js open`, `setOutfallStage`, values from `src/coupler.js startStages`: every toStream/tideGate outfall at max(stage, invert)).
  - Against build B (`raw/TB522-A6.inp` = `raw/CB522-A6.inp` = fe923cc1…c76, the same as 520's) the as-run file differs only in the TITLE, END_DATE/END_TIME and 90 junction InitDepths (the hot-started pipes), exactly as in 520.
- **Utilities.** Inlets faec1a20 (472) and outfalls 31651a87 (12) in all four runs. The start water is the same in all four: 420.4k m³ at 0.50 m NAVD88.
- **Stage at t = 0** (storm.waterLevel interpolated at 04:14Z) is 0.498 m. tide.pts gives the same value.

## Step 2: pass line, cross-checks

- `errorPct` equals swmm_report.rpt's "Continuity Error (%)" in all four runs. Recomputing from the rpt components gives the same values: 4.613, −0.442, −10.407, −3.971 %.
- I recomputed combinedRel with the formula at app/map.js line 2474. That line is identical in FloodSim-cb520 and FloodSim-chk522 (diff of lines 2440-2480 is empty). Using `books`, `results.network` and `results.exchange`, I reproduced the saved fraction to all printed digits in all four runs.
- The surface books close in every run: rel −8.6e−6 (TB522) and 6.1e−6 (CB522).

**SWMM continuity components (10^6 L = 1,000 m³, from swmm_report.rpt):**

| | TB520 | TB522 | CB520 | CB522 |
|---|---|---|---|---|
| External inflow | 5.915 | 5.918 | 31.076 | 31.067 |
| External outflow | 5.427 | 5.429 | 28.651 | 28.642 |
| Initial stored | 1.311 | **2.449** | 1.311 | **2.449** |
| Final stored | 2.551 | 2.552 | 5.022 | 5.022 |
| Flooding, evap, exfil, DWF, RDII, GW | 0 | 0 | 0 | 0 |
| Residual (in + init − out − final) | −752 m³ | +386 m³ | −1,286 m³ | −148 m³ |
| Continuity error | −10.403 % | +4.613 % | −3.969 % | −0.440 % |
| Highest node errors | J162 66.1, J157 46.1, J293 34.7 % | J162 65.3, J157 45.1, J293 34.8 % | J326 37.0, J325 31.9, J271 27.7 % | J326 37.1, J325 31.9, J271 27.3 % |

**Main books finding.** startStage raised SWMM's initial storage by exactly 1,138 m³ in both runs. Inflow, outflow and final storage moved by no more than 9 m³. So the residual moved by +1,138 m³ in both runs:

- TB: −752 → +386 m³
- CB: −1,286 → −148 m³

The extra start water was booked but carried nowhere: it does not appear in outflow or in final storage. The node error ranking is unchanged (J162 and J157 at about 45-65 % in TB). The in-run node errors are not touched by the option.

TB's 520 deficit (752 m³) was smaller than the water startStage books (1,138 m³), so TB overshoots to +4.6 %. This matches the proposal's FAIL branch: the −10 % in 520 was not (only) the start-up fill.

## Step 3: printed items (not scored)

**A5 at the sensor.** I used EXP-520's method unchanged. My 520 values reproduce EXP-520's verifier exactly (same peaks and onsets).

| | Onset (A5 >= 2 in) | vs logged 18:59Z | Peak | Peak time | vs logged 10.67 in |
|---|---|---|---|---|---|
| TB520 | 18:42:20Z | −16.7 min | 14.41 in (1.578 m) | 20:01:16Z | +3.74 |
| TB522 | 18:42:06Z | −16.9 min | 14.37 in (1.577 m) | 20:01:12Z | +3.70 |
| CB520 | 18:39:02Z | −20.0 min | 15.28 in (1.600 m) | 19:58:00Z | +4.61 |
| CB522 | 18:39:12Z | −19.8 min | 15.24 in (1.599 m) | 19:58:16Z | +4.57 |

- The peak moved −0.04 in in each run, inside the predicted <= 0.3 in. The onset moved −0.2 min (TB) and +0.2 min (CB).
- On the record times the two runs share, the A5 series differ by at most 0.28 in (TB, 19:29Z) and 0.12 in (CB). Only 135 and 91 record times are shared, so this is a partial comparison.
- The start-up fill did not reach the street at the sensor. 520's skill result stands: |CB miss| 4.57 > |TB miss| 3.70 − 1.0.
- **I = CB − TB.** 522: +0.87 in peak to peak, +1.10 in at CB's peak time, +0.08 in at the logged onset. 520: +0.87, +1.26 and +0.08. Both are inside the predicted +0.6 to +1.1 in (peak to peak).

**J216 + J303 share of grate exchange within 100 m** (exchange = volume + backVol + retVol, distance from inlet `ll`):

| Run | Share | J216 + J303 / all |
|---|---|---|
| TB522 | 1.52 % | 21.9 / 1,440 m³ |
| CB522 | 6.24 % | 131.2 / 2,103 m³ |
| TB520 | 1.50 % | |
| CB520 | 6.20 % | |

**O157X gate and J157** (series from hgl.series column of O157X, 10 s rows):

- CB522 discharged 541 m³ (hgl outVol 541.2; rpt 0.541 ML).
  - The gate was open 22.5 % of rows (5.56 h). Peak flow was 0.149 m³/s at 21:14:22Z.
  - J157 max head was 1.511 m at 19:52:04Z (520: 1.512 m, same time).
- TB522 discharged 0.004 m³, so the gate was in effect shut. J157 max head was −0.834 m at 20:28Z (520: −0.853 m).
- The rpt gives J157 surcharged 8.75 h (TB) and 10.48 h (CB), identical to 520. hgl's `surchargedS` field is 0 for every node, so it is not populated.

**Start-up head sag at trunk and outfall-adjacent nodes.** What the files allow:

- hgl.json saves only maxHead/tMax per node, and the rpt only average and maximum depth. Neither has a head time series or a minimum. **A start-up sag (a dip in head in the first steps) cannot be measured from the saved files.** Core's K3/K6/K12 concern remains untested here.
- Proxies:
  - Trunk nodes J331, J341, J17, J343 (above the four free outfalls) have the same rpt average depth (3.28, 2.80, 1.91, 2.75 m), maximum depth and surcharge hours (24.67 h) in 520 and 522. Their max heads agree within 0.002 m.
  - J157, J162, J293, J321 and J101 agree within 0.02 m in max head and 0.01 m in average depth.
  - In no run does any wet node reach its maximum in the first 60 s, so there is no start spike.
  - Outfall discharge in the first 10 min was 10.9 m³ (TB522) vs 11.3 (TB520), and 10.6 (CB522) vs 11.0 (CB520). At t = 2 s it was 0.0010 m³/s with startStage on vs 0.0064 off. So there was no start-up drain pulse out of the pre-filled pipes. If anything, early outflow was smaller.

**Per-outfall start and end pipe volumes.**

- books totals:
  - pipesStart 1,311 → 2,449 m³ (TB and CB)
  - pipesEnd TB 2,551 → 2,552 m³
  - pipesEnd CB 5,022 → 5,022 m³
- **Per-outfall start and end volumes are not saved.** swmm.js computes `shaft.edgeStart`/`edgeEnd` in memory, but summary.json does not carry them.
- The closest measure is my estimate from the .inp geometry, stage 0.498 m and the junction InitDepths:
  - SWMM's start law (conduit volume = L·A(mean of end depths)) gives a total Δ of **+1,170 m³**, against the booked +1,138 m³.
  - Core's L·a/2 outfall-half law gives 881 m³ at start and 883 m³ at the end-of-run stage 0.588 m. The end figure assumes the outfall end sits at the stage, which a gated outlet need not.
- **Of the +1,170 m³, 1,108 m³ is in the outfall conduits of the 32 flap-gated off-site outlets (tideGate), and only 62 m³ in the free outfalls (all in O331X).**
  - In TB522, 28 of those 32 gated outlets have an upstream junction that never wets (rpt maximum depth 0.00, for example J188, J68, J292). That holds in TB520 as well.
  - 881 m³ of the booked start water sits behind those 28 closed gates. Pipes whose upstream end stays dry all run cannot physically hold it.
  - My inference: this is where the booked-but-vanished water is. startStage applies the tide to gated outlets as well as open ones, and SWMM books a conduit at the mean of a dry junction and a tide-level outfall behind a gate.
  - It cannot be confirmed from saved files.

| Outfall | Type | Invert m | Up node | Start est. off m³ | Start est. on m³ | Δ | L·a/2 start | L·a/2 end | Up-node max depth TB522 m | rpt discharge TB522 / CB522 m³ |
|---|---|---|---|---|---|---|---|---|---|---|
| O188X | gated | −2.51 | J188 | 0.0 | 113.1 | +113.1 | 56.5 | 56.5 | 0.00 | 0 / 2226 |
| O292X | gated | −2.82 | J292 | 0.0 | 86.6 | +86.6 | 43.3 | 43.3 | 0.00 | 0 / 1623 |
| O68X | gated | −1.90 | J68 | 0.0 | 86.6 | +86.6 | 43.3 | 43.3 | 0.00 | 0 / 2441 |
| O157X | gated | −2.75 | J157 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 1.42 | 0 / 541 |
| O293X | gated | −3.13 | J293 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 1.40 | 0 / 340 |
| O339X | gated | −1.69 | J339 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 0.00 | 0 / 1707 |
| O255X | gated | −2.14 | J255 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 0.00 | 0 / 1255 |
| O335X | gated | −2.89 | J335 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 0.00 | 0 / 1191 |
| O101X | gated | −2.20 | J101 | 0.0 | 63.6 | +63.6 | 31.8 | 31.8 | 3.24 | 296 / 765 |
| O331X | free | −3.08 | J331 | 452.8 | 514.4 | +61.6 | 257.2 | 257.2 | 4.33 | 2589 / 3319 |
| O52X | gated | −1.13 | J52 | 0.0 | 44.2 | +44.2 | 22.1 | 22.1 | 0.00 | 0 / 476 |
| O231X, O147X, O295X, O321X, O270X | gated | | | 0.0 | 35.8 each | +35.8 each | 17.9 each | 17.9 each | 0 (J321 1.29) | |
| 17 more gated outlets | gated | | | 0.0 | 0-28 each | +217 total | | | 0.00 | |
| O343X, O17X, O341X | free | | J343, J17, J341 | 25.9, 12.0, 100.7 | same | 0 | 13.0, 6.0, 50.4 | same | 3.79, 2.95, 3.84 | 1719/2313, 768/721, 931/1341 |

The full per-outfall table is in `res.json` under `step3.startup.per_outfall`.

## Chart

`exp522-chart.png` has two panels on one UTC axis:

- **Top panel:** A5 for CB520 and TB520 (dashed, dark) and CB522 and TB522 (solid), all "modelled". The logged onset marker and the logged peak line (its time is not logged) are labelled "observed, FloodNet via EXP-520 score". A text box gives each run's SWMM continuity, combined balance and peak, and notes that the dashed lines lie on the solid ones.
- **Bottom panel:** Inwood tide from summary tide.pts, "observed, USGS 01311850".

Title as specified.

## Caveats

1. The verdict rests on a single saved number, SWMM's own continuity error, which the rpt confirms. It is 2.6 points over the line, so it is not marginal.
2. The decomposition (booked start water vanishing behind flap gates) is an inference from .inp geometry plus "Δinitial = Δresidual, all other components unchanged". The booked +1,138 m³ is SWMM's figure. My estimate of +1,170 m³ under SWMM's start law is 3 % off, possibly because of conduit lengthening (LENGTHENING_STEP 1) or other details I did not model.
3. A start-up sag is not observable. There is no head time series and no node minimum in the saved files.
4. Per-outfall start and end volumes are estimates. The end-of-run per-outfall storage is not saved at all.
5. The A5 series comparison uses only shared record times. Peaks and onsets use each run's own records.
6. I had seen the logged values (in the brief and in EXP-520's files) before computing A5. They play no part in the pass line.

**Confidence: 88/100** for the verdict (FAIL on TB522 SWMM continuity; CB522 and both combined balances pass). **60/100** for the gated-outlet explanation of where the start water goes.
