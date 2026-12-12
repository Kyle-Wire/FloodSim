# EXP-2026-408: Michael TEST half: does the CORA reanalysis shape beat the gauge as the edge level?  (short proposal, T1)

Model / component: surge edge level (no model run)   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-f9f6rh   Flood type (FloodSim only): storm surge

1. **Question.** EXP-407 found both observed edges (gauge, sensor) 16-19 in LOW on Michael, because no instrument stood
   near the peak. Does a hydrodynamic model's shape between gauges (NOAA CORA-GEC, ADCIRC+SWAN with gauges assimilated,
   500 m, daily max) carry the missing local peak? Same formula as Sandy S3 (`cora_check.py`): edge = nearest complete
   gauge peak + (CORA max at the mark - CORA max at the gauge), Oct 9-11 2018. Kills "a hydrodynamic edge fixes the
   unseen-peak problem" if it does not beat the gauge by 1 in.
2. **Prediction.** Written before running. Non-wave TEST marks (the 11 of EXP-407): gauge 16 in -> CORA 8-12 in,
   lean shrinking from -16 to -4..-10 in. Open coast (70): 19 in -> 12-16 in, still low (run-up not in a daily-max
   still-water field). Gain >= 3 in on both. On Sandy this formula gave 10.7 -> 7.6 in.
3. **Test.** T1, CPU: `python benchmarks/surge/cora-michael.py <daily_max_201810.nc>` (public NOAA Open Data,
   s3 noaa-nos-cora-pds, cora_gec/500m_grid/derived_products/daily_max/). TEST marks only, the scorable set and gauge
   rule of data-check-michael.py; marks with no CORA node within 3 km are dropped and counted.
4. **Pass line** (STORM2-PLAN.md, written 10 Dec): reanalysis shape "holds" if its median |miss| over non-wave
   scorable TEST marks beats the gauge by >= 1 in (0.0254 m). Reported beside: open coast, n marks and cells.
   Note for the product: CORA ends in 2022, so a "holds" says a surge model edge is worth building, not that CORA
   itself can serve future storms.
5. **Cost.** CPU minutes; one 289 MB public file. No GPU.

## Result (append only, never edit the lines above)
12 Dec 2026, `cora-michael.py` on NOAA CORA-GEC daily_max_201810.nc (Oct 9-11), the 81 scorable TEST marks of
EXP-407 (none dropped for want of a CORA node). results/michael-cora.json, residuals/michael-cora.csv,
chart results/16-surge-michael-edges.png.

- Non-wave (11 marks, 5 cells): gauge 0.411 m (16 in), CORA-shaped 0.988 m (39 in), both low. Gain -0.58 m.
  **Verdict: DOES NOT HOLD.** Open coast (70): gauge 19 in, CORA 22 in, both low.
- CORA's own peak at the gauges is far below the record where the storm hit hardest: Panama City CORA 1.14 m (MSL)
  vs observed 1.86 m (NAVD88), Apalachicola 2.12 vs 2.61; Cedar Key, far east, CORA 1.93 vs 1.72. The reanalysis
  does not carry Michael's core surge, so its shape between gauges points the wrong way near landfall.
- Prediction (8-12 in, gain >= 3 in) MISSED badly. Sandy (10.7 -> 7.6 in) did not carry over: Sandy's surge was
  broad and slow, which a 500 m reanalysis on reanalysis winds resolves; Michael's was a small, fast core.

**Learned.** No open edge source tried (gauge, storm sensors, CORA) recovers Michael's local peak; all read low by
16-39 in in the bays. For past storms the only fix is a sea level from a surge model that resolves the storm core.
For the product, which maps risk rather than replaying storms, the natural open source is NOAA's SLOSH
maximum-of-maximums surge by hurricane category (not opened yet; a candidate for the next Stage 2 look, not a lead).
**Decision:** no GPU on Michael; the surge thread's edge-level lead is closed for now; SEALED stays unread.
