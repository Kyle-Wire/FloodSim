# "Tested here" flag (area of applicability), item A of the ML ranking

Built 9 Dec 2026. `aoa.py` holds the method (class `AOA`: fit on tested sites, `label()` new places as
`tested_here` / `unlike_tested` with the dissimilarity index). Method: Meyer & Pebesma (2021), written fresh. A label,
never a switch: nothing is turned off out of range.

First look (pass rule in the `aoa.py` docstring, written before running): leave-one-out over the 23 cycle-2 DEV river
sites (`cycles/c2/triage/c2-sites.json`, error before G3), features = catchment area, slope, 2-yr and mean flow,
channel width and depth, bridge, altitude. No measured stage is used.

| Spearman DI vs abs miss | Median miss, most-like third | Median miss, most-unlike third | Flagged | Verdict |
|---|---|---|---|---|
| 0.28 (rule > 0.30) | 0.53 m (1.7 ft) | 1.23 m (4.0 ft) | 1 (Rhode Island, 3.72 m miss) | FAIL (narrow) |

Reading: the signal is there (the unlike third misses 2.3x more; the one flagged site is the worst miss on the list),
but n = 23 and three unlike sites are fine, so the rank correlation falls just short. Not tuned after seeing it.
Next: the same flag on the pluvial DEV sensors, which is what report readings rest on (reports run rain only).

```bash
python3 benchmarks/aoa/aoa.py; python3 benchmarks/aoa/chart.py out.png; python3 -m pytest -q benchmarks/aoa/test_aoa.py
```
