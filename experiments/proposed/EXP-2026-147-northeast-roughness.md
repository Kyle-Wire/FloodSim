# FloodSim/EXP-2026-147: is the Northeast high bias roughness or a downstream control? (T1, CPU, DEV only, standing approval)

Proposed 19 Dec 2026 after EXP-2026-146 FAILED: the bed is not the main cause (no carve at 3 of 4 gauges). The DEV sites are
Pennypack 01467048 (+1.43 m), Red Clay 01480015 (+0.62), Manasquan 01408029 (+0.20) and Sicklerville 01410784 (+0.17).

1. **Question.** For each site's own gauge section (2 m model ground, steps' flows), how much would the channel and floodplain
   Manning n have to drop to remove e? Is that inside the published range for the land cover? And is e instead set by a
   downstream control, such as the held outlet level, a weir/riffle or a bridge, that the model holds too high?
2. **Prediction.** At Pennypack the n needed is below the low end of Arcement & Schneider (1989) for its cover, so n alone
   can't explain +1.43 m and a control below the gauge is the larger part. At Red Clay, Manasquan and Sicklerville, an n change
   inside the range covers e.
3. **Test.**
   - (i) Normal-depth Manning on the gauge section, with the run's own n field. Find the factor k on n that matches the
     observed rating at the step flows. Observed is DEV and spent; it comes from the verifier residual tables, not re-read.
   - (ii) From the saved run grids (max_wse is allowed now that all four are DEV): the water-surface slope from the gauge to
     the outlet vs the bed slope. Name any reach where the water surface goes flat (a control) and what sits there (bridge,
     weir, held level).
   - (iii) physlib.inputmc-style input budget: perturb n, ground (lidar ±0.15 m) and step flow (±5 %) by their stated
     uncertainty.
4. **Pass line.** Roughness lead: k inside the published n range at >= 3 of 4 sites AND the input budget's n share >= 50 %
   of e. Control lead: a flat water-surface reach within 2 km below the gauge at Pennypack whose removal in 1D Manning gives
   >= 0.5 m. A lead goes through residuals.gate and then to a GPU card for Kyle (DEV only); no lead = park, stated range stays.
5. **Cost.** CPU, under 1 h, DEV only. Nothing is fresh-scored.

## Result (19 Dec 2026, CPU, runs -0024..-0027, 8edf95d, c8/exp147/; DEV only)
Published range, now opened: Arcement & Schneider 1989 (USGS WSP 2339, https://www.fhwa.dot.gov/bridge/wsp2339.pdf), Table 1.
Base n for gravel is 0.024-0.035, cobble 0.030-0.050 and boulder 0.040-0.070, plus Table 2 adjustments. A natural channel's
low end is about 0.025.

| Site | Needed n (factor k) | Inside the range? |
|---|---|---|
| Pennypack | 0.015-0.026 (k ~0.25, from 0.06-0.08) | no (at or below the floor) |
| Red Clay | k ~0.5 | yes |
| Manasquan | k 0.7-0.8 (from 0.10) | yes |
| Sicklerville | can't be judged (bed at the water surface at low flow; EXP-146 carve 0.33 m) | n/a |

- Roughness clause: 2 of 4 inside the range (needed >= 3). The input budget gives n the largest share at 3 sites, but ±20 %
  n moves the level only 0.2-0.4 m (< 50 % of e at Pennypack). **Roughness lead FAILS as written.**
- Control clause (Pennypack): the water surface falls steadily to the outlet, with no flat reach. **FAILS.**
- **Post hoc finds (not leads until gated):**
  - (1) The model's channel n is high: 0.06-0.08 at Pennypack and 0.10 at Manasquan, vs 0.03-0.05 for a natural gravel or
    cobble channel. Channel cells may take a land-cover (e.g. forest) n rather than a channel n. That is an input question,
    to answer before any physics change.
  - (2) Red Clay: a 2 m raised strip across the creek about 1.2 km below the gauge, with no bridge listed. Water ponds
    behind it for about 500 m, and the estimated ponding is about 0.64 m, roughly all of e. It could be a bridge deck or road
    fill left in the ground.
- Prediction: right for Pennypack ("n alone can't"), wrong on its control part. The rest is partly right.
- Next: EXP-2026-148 (CPU) checks both finds.
