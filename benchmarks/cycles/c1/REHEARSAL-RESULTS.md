# Cycle 1 phase 3 rehearsal: results (8 Dec 2026)

DEV sites only (spent RT-1 sites). No claim rests on these numbers. Plan: `REHEARSAL.md`; reading: `rehearse/keep.mjs`
(pushed 1c9acc7 before scoring). Chart: `rehearse/results/c1_rehearsal.png`; numbers: `rehearse/results/keep-summary.json`
(full file on THE-COW, `sparc-live/logs/c1-keep.json`).

## Runs
14 runs on THE-COW (R1 06709530 Plum Creek, R2 06730200 Boulder Creek × main, cand, cand without F1/F2/F3/F6/F7),
7 Dec 21:36Z to 8 Dec 06:53Z, ALL_DONE rc=0, 29-58 min each. F4 is a scoring rule: cand-F4 = cand scored without it.
**R3 (Rock River, bridges) was not run** (not staged in time).

## Tool fields (rule: any fault stops the rehearsal)
All 14: setup ok, all steps steady, no tool fault. F4 fired "fit" on 41 of 42 steps (Boulder cand-F3 step 3: hold).
Candidate runs read one section cell at the gauge (F6 by design); main and cand-F6 read 52 (Plum) / 55 (Boulder) cells.
Faults found and fixed on the way (no effect on run outputs): scorer CLI guard silent on Windows (7ef671e; tool-field
files backfilled after the queue); a covered headed Edge window throttled run 6 to ~0 % GPU (c9a2e38).

## Levels vs USGS measurements (scored bands)
| version | pooled median abs error (keep.mjs) | matched rows (3 Plum + 6 Boulder) | Plum | Boulder |
|---|---|---|---|---|
| main | 0.293 (n 10) | 0.270 | +0.46..+1.09 | −0.17..−0.32 |
| cand | 0.292 (n 9) | 0.292 | +0.38..+1.04 | −0.19..−0.34 |
| cand−F1 | 0.291 | 0.267 | | |
| cand−F2 | 0.301 | 0.278 | | |
| cand−F3 | 0.294 | 0.294 | | |
| cand−F4 | 0.293 | 0.293 | | |
| cand−F6 | 0.279 | 0.279 | | |
| cand−F7 | 0.315 | 0.292 | | |

keep.mjs counts different rows per version: the lowest Plum measurement (11.015 m³/s) sits just below the candidate's
lowest step flow at the gauge (11.017), so it drops out for 4 of 8 versions. The matched-row column removes that.

## Verdict under the frozen rules
- **Rule 1 (candidate no worse than main by > 0.05 m): PASS** both ways (−0.001 as registered; +0.022 matched).
- **Rule 2 (drop a fix whose removal helps by > 0.05 m): no fix dropped** (largest: removing F1 helps 0.025 matched).
- Caveat: R3 not run; the rule was written as pooled over R1-R3.

## What it shows
- The fixes move the gauge level by 0-8 cm; the site errors are 17-110 cm. The candidate lowers levels at both sites:
  right direction at Plum (reads high), wrong at Boulder (reads low).
- F1 deepens the bed under the gauge by 1.3 m (Plum) and 0.7 m (Boulder) yet moves the level only 1-2 cm. Something
  other than the channel holds these levels (lead below).
- F3, F4, F7 change nothing measurable at these gauges. F6 (section read) lowers the level 2-6 cm vs the point read.
- Plum's reference is unstable: two measurements 0.1 m³/s apart differ by 0.55 m (RT-1 flagged it).
- Plum: 11 culverts through road fills have no mapped size (0.6 m assumed); the model ponds behind them. Diagnostic
  (profile, culvert positions) requested; see below.

## Disclosure
At 03:20Z, with 7 of 14 runs filed, a diagnostic chart on THE-COW put Plum's gauge levels beside its measurements
before all runs were in (REHEARSAL.md says after). DEV data; nothing in keep.mjs or the plan changed after it.

## Diagnosis (8 Dec 07:00-07:20Z, read-only on THE-COW, DEV runs)
1. **Downstream control ruled out.** Plum's 11 unsized culverts are all off the main stem (39-552 m away, on tributaries
   and the High Line Canal); Boulder has one, on the Feeder Ditch. Neither water surface ponds behind a fill; both fall
   at about the bed slope. Profiles: THE-COW `sparc-live/logs/c1-profile-<site>.json`.
2. **Tool fault found: F1's carve barely reaches the channel.** Re-running the candidate's own applyBathymetry without
   the solver: carved cells 8,670 (Plum) / 6,681 (Boulder), median 1.34 / 0.91 m deep, but only **1.6 % / 2.8 %** of the
   channel the run wets at the top flow (main max depth > 0.3 m within 30 m of the stem); 32 % / 36 % of stem samples
   have a carved cell within 6 m; no carve at the Boulder gauge. Cause: the carve mask is `flatWater` grown from OSM
   waterway lines over hydro-flattened lidar. These creeks are not flattened, so the mask stays a 1-2 cell trench along
   the OSM line (which often leaves the real channel, and also follows ditches and drains). BED-1's ~28 m bankfull width
   at Plum would be ~30× the carved area. Maps: THE-COW `sparc-live/logs/c1-carve-<site>.png`.
   F2 (Jarrett n) reads its channel from the same mask, so it is equally narrow.
3. Under REHEARSAL.md ("any tool fault stops the rehearsal, becomes a sandbox case, and is fixed in the candidate
   before phase 4"), **phase 4 and the rt4 look are on hold** until F1 has a channel mask that covers the channel
   on unflattened streams, its sandbox case passes, and the F1-on variants are re-run.
