# P10 step 4: does the score's read point matter? (CPU only, DEV only)

**Question.** Step 3 found that at CA the 50 m wet-cell median reads 38–60 m below a flume gauge, and that at AL and TN a
measurement just under the lowest step flow is dropped. If the gauge level is read at the stem station and the step
bound is made inclusive, do the G3 errors change?

**Pass rule (written before scoring).** This is a diagnostic only: no model is kept or dropped. A read change that moves
the pooled G3 median |error| by ≥ 0.10 m, or any site by ≥ 0.15 m, would be "the score's read point matters".

## What was changed

`benchmarks/rating/rt2/score.mjs`: this scorer wrote every `rt2-score.json` in cycle 2. The new options are off by
default.

- **`SCORE_READ=station`**, which needs the station point (`--station x,y` or `SCORE_STATION`):
  - Each step's level is the median of the wet gauge cells within 10 m of the snapped-stem point nearest the gauge.
  - A step with no such wet cell falls back to the usual 50 m median. Each level records `read: station | window50`,
    and the CLI prints it per step.
  - The station points come from `../ratingslope/ratingslope.json` `station_xy`, computed with the same stem snapping
    as step 3.
- **Inclusive step bound**, on with the station read, or alone with `SCORE_INCLUSIVE=1`: a measurement up to 0.5 %
  outside the lowest or highest step flow is read at that step (`clampedTo` on the row).
- **No overwriting**: a diagnostic run writes `rt2-score-station-incl.json`, never the filed `rt2-score.json`.

**The default is unchanged.** I rescored all 17 saved runs with the default options: 10 G3, 4 G36-K1 and 3 G36S. Each
result equals the filed `rt2-score.json` exactly as JSON, every level and row included. The one difference is a label:
the four G36-K1 files carry `project: "C2 <id> G36"`, the folder's name before the K1 rename. The rating tests and the
c1 rehearsal scorer checks still pass.

## Results (G3, high-flow error in m)

| site | default (filed) | inclusive only | station + inclusive | station 20 m | steps read at station | kept default → station |
|---|---|---|---|---|---|---|
| CO | −0.290 | −0.290 | −0.254 | −0.228 | 3/3 | 9 → 9 |
| SD | −0.336 | −0.331 | −0.331 | −0.331 | 0/3 (nearest recorded cell 23 m away) | 16 → 17 |
| AL | −0.123 | **−0.034** | −0.048 | −0.035 | 3/3 | 3 → 4 (2016, 33.414 vs step 33.41) |
| MN | +0.477 | +0.477 | +0.470 | +0.465 | 3/3 | 4 → 4 |
| WV | +0.605 | +0.645 | +0.647 | +0.647 | 3/3 | 3 → 4 |
| PA | −0.042 | −0.042 | −0.042 | −0.041 | 3/3 | 3 → 3 |
| NY | +1.121 | +1.121 | **+0.951** | +0.951 | 3/3 | 4 → 4 |
| NH | +0.738 | +0.759 | +0.728 | +0.769 | 3/3 | 5 → 6 |
| TN | +0.538 | **+0.695** | +0.695 | +0.718 | 0/3 (nearest recorded cell 12 m away) | 2 → 3 |
| CA | −0.464 | −0.464 | −0.464 | −0.464 | 0/3 (nearest recorded cell 15 m away; dry at 20 m) | 18 → 18 |

Pooled G3, default → station:
- Median |error|: 0.471 → 0.467 m.
- Median signed error: +0.217 → +0.214 m.
- Sites within ±0.30 m: 3 → 3.

**Verdict: the read point does not matter for the pool.** Two single sites move by 0.15 m or more: NY (−0.17 m) and
TN (+0.16 m).

### Findings

1. **NY** reads 0.17 m lower at the station (+0.95 m instead of +1.12 m) and stays the worst site. The 50 m window
   takes in cells up to 2 m higher on the steep reach upstream of the gauge.
2. **The inclusive bound cuts both ways.** It helps AL (−0.12 → −0.03 m: the 2016 visit is now read) and hurts TN
   (+0.54 → +0.70 m: the added measurement reads 0.84 m high). WV, NH and SD each gain a measurement and move by at
   most 0.04 m.
3. **CA cannot be read at its station from the saved runs.** `gauge_cells.json` has no cell within 15 m of the stem
   station, and the cells within 20 m are dry. As step 3 found, the lidar there stands above the measured water.
   - Step 3's station level, read from the max-WSE grid, would put CA's top step about 0.34 m higher, so about
     −0.24 m. That read exists only for the top step, not for every step.
   - A full station read at CA needs the gauge cells recorded around the stem point in a new run.
4. **SD and TN** also have no recorded cell within 10 m of the station: their stems sit 72 m and 23 m from the gauge
   point. The station read falls back to the 50 m window for every step.
5. **G36 / G36S:**
   - MN, PA and NH move by at most 0.07 m.
   - MN G36S goes −0.21 → −0.28 m with the inclusive bound.
   - NY G36-K1 cannot be scored with the station read. Its station cells are dry at the lowest step, so the fallback
     reading at that step sits above the station levels and fails the falling-level rule.
   - At 20 m, NY G36-K1 reads −1.12 m against −0.51 m filed. In NY's K1 bed the water at the station sits about 0.6 m
     below the 50 m median.

## Files

- `scoreread.mjs`: driver. It rescores each run and checks that the default reproduces the filed score.
- `scoreread.json`, `scoreread.csv`: per run, all variants, steps kept, reads per step, clamps and levels.
- `chart.py`, `scoreread.png`.
- Log: `C:\Users\kylew\sparc-live\logs\Flood--c2-scoreread.log`, ending in `[10/10]`, `ALL_DONE`, `rc=0`.
