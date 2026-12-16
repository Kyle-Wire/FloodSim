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
Run 16 Dec 2026 ~02:22Z, cloud CPU, three jobs side by side (53 s wall each for 2 h, vs 515 s at 1 m: ~10× cheaper).
Results `benchmarks/slr/sandbox/results/exp611-inertial-{strip,hollow}-*.json`.
Planted check read first: flat strip at 2 m, front at 1 h 370.3 m vs zero-inertia 365.9 m (+1.2 %): PASS.

| time | 1 m (609) | 2 m mean | ratio | 2 m max | ratio |
|---|---|---|---|---|---|
| 0.5 h | 130 m³ | 123 m³ | 0.94 | 44 m³ | 0.34 |
| 1 h | 231 m³ | 211 m³ | 0.91 | 65 m³ | 0.28 |
| 2 h | 431 m³ | 385 m³ | **0.89** | 108 m³ | 0.25 |

Books ≤ 5e-15. **Verdict: PASS** with the 2×2 mean (within ±25 % at all three times, a little slow); the 2×2 max fails
(it raises the plateau as well as the rim and chokes the sheet flow, 4× too slow). The fill-time estimator for EXP-612 and
the report rule is the independent inertial reference on 2 m mean cells; it reads about 10 % slow at LaPlace, i.e. its
fill time errs long, which is the safe side for "bathtub is an upper bound" and the unsafe side for "not yet full";
the rule quotes it as ±25 %.
Prediction scored: mean 450-700 m³ MISS (385: coarsening made it slower, not faster; averaging lowers the rim but
also smooths the plateau's channels); max 250-450 m³ MISS (108).

Re-check under EXP-2026-612 A1 (16 Dec 2026 ~03:05Z; θ = 0.7, de Almeida 2012 eq. 23 weighting, needed for deep ponds):
LaPlace hollow at 2 h, 1 m 278.9 m³, 2 m mean 281.2 m³ (**ratio 1.01**; 0.5 h and 1.5 h within 2 %); flat strip at 1 m,
front 367.8 m vs 365.9 (+0.5 %). The 2 m mean estimator still PASSES. θ itself matters on the thin sheet: θ = 0.7 puts
35 % less into the hollow than θ = 1 (279 vs 431 m³), so the champion's 341 m³ now sits between the two forms of the
reference (1.22× the θ = 0.7 form, 0.79× the θ = 1 form). 609's verdict (the slow fill is the physics, champion and
reference agree within 1.5×) holds either way; the spread between the two forms (~±25 %) is the reference's own
uncertainty and goes into the report rule's fill-time range.
