# EXP-2026-611: Is the independent inertial reference still right at 2 m, so a fill-time estimate per place is cheap?  (short proposal, T1)

Model / component: fill-time estimator for the report rule (sea-level rise)   Owner (thread): "Improve sea-level rise flooding for the Northeast"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: `vd-laplace-la` (validation domain, the known answer) feeding northeast-1 `<region>.flood-slr` Gate C/D (the report rule's fill-time estimate).   Champion: none   Flood type: sea-level rise

Background. EXP-2026-609: `benchmarks/slr/sandbox/refs/inertial2d.py` (independent local-inertial, numpy) puts 431 m³ into
the LaPlace hollow in 2 h at 1 m, n 0.035 (champion 341). A report rule needs a fill time per hollow; at 1 m a whole
northeast hollow for days of tides is too slow on cloud CPU. Coarsening to 2 m is 8× cheaper (4× cells, 2× time step)
but can lower a thin rim (mean of four cells) and so open the hollow faster.

1. **Question.** On the 609 domain and setup (rim held at 1.91 m, n 0.035, no infiltration, 2 h), what does the same
   reference give at 2 m with (a) the 2×2 mean of the 1 m DEM and (b) the 2×2 max (keeps rims, a conservative choice)?
2. **Prediction.** (a) 2 m mean: 450-700 m³ (1.05-1.6× the 1 m 431; the rim low point drops a few cm); (b) 2 m max:
   250-450 m³.
3. **Test.** T1, `python3 benchmarks/slr/sandbox/refs/inertial2d.py --hours 2 --coarsen 2 --agg mean|max` (a `--coarsen`
   option added before the run; default 1 keeps 609 identical). Cloud CPU ~3 min each. Planted check: the 607 flat strip
   at 2 m, front at 1 h within ±10 % of the zero-inertia reference. Bucket: DEV.
4. **Pass line.** PASS if one aggregation is within ±25 % of the 1 m volume at 0.5, 1 and 2 h: that aggregation becomes the
   fill-time estimator for 612 and the report rule. FAIL: estimates stay at 1 m (cost noted in the rule).
5. **Cost.** < 15 min cloud CPU, 0 GPU. Standing approval (rule 9); proposal pushed before the run.

## Result (append only, never edit the lines above)
