# BED-3: a learned riverbed model from USGS channel surveys, and the DEV channel check (written 8 Dec 2026, before any data is read)

Fast-loop study under project rule 10 (one-line pass rules, fixed here before scoring). CPU only. Background: project
files `flood-riverbed/RIVERBED-DATA-OPTIONS.md` (7-8 Dec) and BED-1 (`../bed/`, median measured area 4.1× the Bieger
curve at 91 non-RT gauges).

## Why

RT-3 scored configuration A (lidar only, **no carve**). Its intermediate look (FloodSim PR 44, `rt3/intermediate.json`,
DEV since 7 Dec) read high at 20 of 23 sites, median miss 0.54 m, mean +0.82 m. Two questions:

1. **Check B.** Do the 23 DEV sites with the biggest high misses have the biggest channels hidden under the lidar water?
2. **BED-3.** Can a model trained on USGS's measured channels predict width, depth and shape at rivers without a gauge,
   much better than the curves FloodSim uses (Bieger nationwide; cycle 1's BED-1 law, `bed1Bankfull`)?

## Data (all public domain / CC0)

- **HYDRoSWOT** (USGS data release doi 10.5066/F7D798H6, CC0): 200,000+ ADCP measurements at 5,000+ stations; mean depth,
  max depth, width, velocity, stage, discharge, station metadata.
- **USGS Water Data API** `channel-measurements` (newer visits, width, area, velocity, flow, channel material and
  stability), `monitoring-locations` (drainage area, coordinates, altitude), `peaks` (Q2 = median annual peak since 1990,
  at least 10 peaks, as BED-1).
- **NLDI / NHDPlus** (api.water.usgs.gov) for reach slope where reachable. If not reachable, phase 1 runs without slope
  and says so.

## Who is held out (fixed now)

- **TEST, never read or trained on:** every gauge in `rt2/candidates.json` rows, `rt2/sites.json`, `rt3/sites.json`
  (roster and reserves) and the RT-4 draft registration, **except** the 23 DEV gauges below. Their channel data may be
  downloaded with the rest but are dropped before any statistic is computed, and nothing about them is printed.
- **DEV check set:** the 23 scored gauges in FloodSim PR 44 `rt3/intermediate.json`. Excluded from training; used only
  as a final check of the trained model and for check B.
- **Training pool:** everything else.

## Check B (DEV channel check)

Per DEV gauge: in-bank channel measurements (flow ≤ 0.8 × Q2, the audit's BED-2 filter; since 2000 where available,
else all), median width W_m, mean depth D_m = A_m / W_m, max depth where HYDRoSWOT has it.

- **B1 pass line:** Spearman ρ between the site's intermediate error (`error`, m) and D_m is ≥ 0.4. That says the
  hidden channel explains the high misses. ρ < 0.2 says it doesn't, and roughness or structures lead instead.
- **B2 (reported, no pass):** D_m and W_m against the Bieger curve, BED-1 law and BED-3 at each site; chart error
  against D_m.

## BED-3 model

- **Targets:** ln W and ln D at a measurement, plus the shape ratio D_max / D_mean where available (parabola 1.5,
  triangle 2, rectangle 1). Predicted as a surface over flow: the model takes ln(Q / Q2) as an input, so one model gives
  width and depth at any flow, including bankfull (Q = Q2) for the carve.
- **Features, phase 1:** ln drainage area, ln Q2, ln(Q2 / area) (runoff), ln(Q / Q2), latitude, longitude, altitude,
  Bieger physiographic division, channel material where recorded, reach slope (NLDI) where reachable. Phase 2 (not now):
  climate, geology and land cover from EPA StreamCat after a licence check.
- **Model:** gradient-boosted trees with quantile outputs (p10, p50, p90), or a quantile random forest. One row per
  measurement, weighted so each gauge counts equally.
- **Split:** grouped 5-fold cross-validation **by state** (a whole state is unseen in each fold). Metrics on gauge
  medians at Q between 0.5 and 1.5 × Q2.
- **Baselines, same gauges:** Bieger nationwide curve; BED-1 law (`bed1Bankfull` with the gauge's Q2).

**Pass lines (fixed now):**
- **P1:** state-held-out depth R² ≥ 0.5 **and** |median ln(D_pred / D_meas)| ≤ 0.1.
- **P2:** state-held-out median |ln(D_pred / D_meas)| at least 25 % below the BED-1 law's.
- **P3:** on the 23 DEV gauges, median |ln(D_pred / D_meas)| below the BED-1 law's.
- **P4 (range):** the p10-p90 band contains the measured depth at 70-90 % of held-out gauges.

If P1-P3 pass, BED-3 becomes a curve choice in `src/bathymetry.js` (`CURVES.BED3`, behind a switch, off =
bit-identical) for the next candidate. If P4 passes, its p10 and p90 depths are the riverbed half of each house's range.

## How it shows on SPARC Live

Log `Flood--bed3.log` with `[k/N]` progress lines and a final `ALL_DONE` or `rc=1`.

## Outputs

`bed3/results/<time>/`: `checkB.json`, `bed3-cv.json`, `bed3-dev.json`, charts (error against D_m; predicted against
measured depth, model vs curves; band coverage). Never overwritten. Raw downloads stay in a git-ignored cache.

## A1 (8 Dec 2026, ~03:45 UTC): riverbed runs on DEV sites (GPU), written before any run

Seen before writing: BED-3 results P1-P4 pass, check B ρ 0.27 (inconclusive); BED-3b sandbox 7 of 8. No DEV site has been
run with any carve.

- **Sites (6 of the 23 DEV):** 01115276 RI (+3.72), 03307000 KY (+2.06), 01672500 VA (+2.13), 04276842 NY (+1.57),
  05063398 MN (+0.64, middle), 09143000 CO (−0.29, steep, low).
- **Variants (12 jobs):** (O) **oracle**: carve each site's channel with W and D from its own gauge's measured channel near
  bankfull (median of channel measurements at 0.5-1.5 × Q2, the BED-1 rule; in-bank only if fewer than 2); (L) **learned**:
  `CURVES.BED3` / `bed3Bankfull` with the gauge's Q2 (the ungauged version, no channel material). Everything else as
  RT-3 configuration A: same build, steps, steady rules and scorer. The configuration A errors already in `dev.json` are
  the baseline; no rerun of A.
- **Pass lines:**
  - **O1:** oracle median |error| over the 6 sites ≤ 0.30 m → the riverbed is the main cause; ≥ 0.40 m → not, and
    roughness and structures go first in cycle 2.
  - **L1:** learned median |error| no worse than oracle's by more than 0.10 m → BED-3 goes into the cycle 2 candidate.
- Reported per site: A, O, L errors; the RI site separately (check B suggests a structure there).
- Runs after the c1 rehearsal's ALL_DONE, through `wait_for_gpu.sh`, logged to SPARC Live as `Flood--bed3-dev.log`.

## A2 (8 Dec 2026, ~04:10 UTC): GPU budget, written before any A1 job ran

A1's 12 jobs came to roughly 20-30 GPU hours by the first estimate; the approved budget is 6-8 h, and a full day would
block flood's GPU. The queue is capped at about 8 GPU hours by estimate.

- **Estimate:** each site's RT-3 configuration A wall time (`flood--rt3.log`, 6 Dec) × 2 jobs + ~3 min per job to open,
  carve and score. Per pair: 09143000 CO 0.55 h, 04276842 NY 1.06 h, 01115276 RI 1.31 h, 05063398 MN 1.47 h,
  01672500 VA 3.9 h, 03307000 KY 6.3 h. Cumulative, shortest first: 0.55, 1.6, 2.9, 4.4, 8.3, 14.6 h.
- **Sites that remain (4):** 09143000 CO, 04276842 NY, 01115276 RI, 05063398 MN, run shortest first, each site's O
  then L back to back (8 jobs, ~4.4 h). VA would bring the estimate to 8.3 h before any slowdown from the carved channel
  (a deeper channel can shorten the time step), so it does not fit "about 8 h"; KY (6.3 h alone) does not fit.
  01672500 VA and 03307000 KY are skipped, not started.
- **Scoring:** O1 and L1 are scored as written in A1, as medians over the 4 remaining sites instead of 6 (minimum 3
  sites; if a job fails and fewer than 3 sites have both O and L, the result is reported as incomplete, not scored).
  The RI site is still reported separately. The A1 pass lines and thresholds are unchanged.
