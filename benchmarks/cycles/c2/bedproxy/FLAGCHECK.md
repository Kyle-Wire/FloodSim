# P10 step 0b: a gauge-free "do not carve" flag (CPU, 11 Dec 2026)

Question (compressor thread, gridzip-lab PR 61 603d313): is there a gauge-free flag for sites where the
lidar already reaches the bed (surveyed deficit <= 0.2 m), so a default carve can skip them?

Data: rows.csv, 23 DEV gauges, label = surveyed_deficit_m > 0.2 (18 carve, 5 no-carve).
Best single split per feature, null = max over the 5 full-coverage features with shuffled labels (2,000).

| feature | best split | LOO |
|---|---|---|
| lidar water-surface slope <= 0.0056 -> carve | 21/23 (base 18) | 20/23 |
| reach slope (NHD) | 20/23 | 17/23 |
| bank cover share, bridge within 200 m, drainage | 19-21/23 | not run |

Null p (max over 5 features) = 0.059: a weak lead, not a pass.

Steep lidar water surface (> ~0.5 %) flags CA, SD, RI, CO (4 of 5 no-carve sites; these are also
the weir/flume/riffle controls). It also flags NY (slope 1.7 %, deficit 2.65 m), the site whose gauge
is mapped ~60 m off, so the miss may be the position, not the rule. It misses WY (-0.19, flat).

What it does not fix: PA (0.21) and AL (0.46 est) are flat, would be carved, and are already low
under G3 (-0.04, -0.12). With the compressor's 0.62 m/m response a 0.9 m carve moves both ~-0.56 m,
so "0.9 m unless steep" still fails a "no site worse by > 0.30 m" clause at PA and AL.
Hand forecast (10 sites, G3 -> flagged carve): median |err| 0.471 -> ~0.32; PA and AL grow ~0.56 m.

Decision: no GPU run. Wait for the estimate-bias check (estcheck), then decide with the compressor.
Script: flagcheck.py.
