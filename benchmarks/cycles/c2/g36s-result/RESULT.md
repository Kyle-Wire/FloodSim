# P9, G36S: longer surveyed-bed carve along the corrected channel line: KEEP (11 Dec 2026, 18:41Z)

G36S = G36 at K 1 with two changes made together: the carve reaches 600 m each way along the river instead of 200, and it
follows the lidar-snapped stem (../stemsnap) instead of the NHD line. Three rivers; NY was not run. Chart `g36s.png`, numbers
`scores.json`, standard report `../fast/results/20261211_184119`.

Signed high-flow error, m (model - measured):

| River | G3 | G36 K 1 | G36S | change from K 1 | 1-D expectation, written before |
|---|---|---|---|---|---|
| MN 05063398 | +0.477 | +0.321 | **-0.210** | -0.53 | -0.2 to -0.5 |
| NH 010965852 | +0.738 | +0.561 | **+0.079** | -0.48 | about -0.3 |
| PA 01452000 (control) | -0.042 | -0.164 | **-0.199** | -0.03 | at most about -0.1 |
| median \|error\| | 0.477 | 0.321 | **0.199** | | |

**P9 rule, set before the run:** KEEP if median |error| falls >= 0.10 m from K 1 and no site grows > 0.30 m, PA against G3
also <= 0.30. Gain 0.122; worst growth 0.035 (PA), PA against G3 0.157. **KEEP.** Against G3, report.mjs also says KEEP
(gain 0.278).

Checks:
- All steps steady at all three. No failures, and land cover loaded.
- No gauge cell dried out: 52 of 52 (MN), 16 of 16 (NH) and 47 of 47 (PA) are wet in every run and step.
- The MN sill below the gauge is gone: lowest crossing from the gauge to +100 m 292.83 -> 292.22 m, as planned (292.21).
  From +100 to +400 m it fell 292.30 -> 291.54.

What it does and does not show:
1. Most of the high reading at MN and NH came from too high a bed along hundreds of metres, not only at the gauge.
   MN's water fell about as far at +200 and +400 m (0.7 m) as at the gauge.
2. Both dropped further than the 1-D estimate, and MN now reads low. Carving the gauge's full deficit for 600 m is probably
   too much there: nobody surveyed the bed 600 m away. A smaller K could fit better, but choosing one on these three
   rivers would be fitting to them. Not run.
3. The carve length, the line and (at MN) the smooth-channel footprint changed together, so the gain cannot be split
   between them.
4. The gain over K 1 clears the bar by 0.02 m, on three rivers already used for tuning. This is a fast-loop KEEP, not a validation.
5. It needs a USGS survey at the gauge, so it is a diagnosis. A product version needs the bed deficit from somewhere else.

Scripts: `chart.py`, `sill.py`, `shared-cells.mjs`.
