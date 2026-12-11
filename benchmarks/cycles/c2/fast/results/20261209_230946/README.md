# Flood cycle 2 fast loop, 2026-12-09T23:09Z

Error = mean model-minus-measured level over the high-flow measurements, m. A = RT-3 configuration A (no carve).

| Site | State | bridge | A | G1 | G12 | G3 | G32 | G13 |
|---|---|---|---|---|---|---|---|---|
| 0242354750 | Alabama |  | +0.51 | — |  | -0.12 |  | -0.26 |
| 05063398 | Minnesota | yes | +0.64 | — | — | +0.48 | +0.48 | +0.42 |
| 03202750 | West Virginia | yes | +1.22 | +1.10 | — | +0.60 | +0.66 | +0.58 |
| 01452000 | Pennsylvania |  | +0.18 | — |  | -0.04 |  | -0.49 |
| 04276842 | New York |  | +1.57 | +1.19 |  | +1.12 |  | +0.72 |
| 010965852 | New Hampshire | yes | +1.23 | — | — | +0.74 | +0.76 | +0.56 |
| 03431060 | Tennessee | yes | +0.82 | — | — | +0.54 | — | +0.52 |
| 10265150 | California |  | -0.36 | — |  | -0.46 |  | -0.60 |

- **G13 (G3 + G1 flight-day carve, gauge-reach):** DROP — median |error| 0.508 → 0.54 m over 8 sites run (gain -0.032, needs ≥ 0.10), worst site growth 0.451 m (needs ≤ 0.30).
- Reproduction (main at CO vs RT-3 A): not run (A —, main —).
- **G1:** incomplete — median |error| undefined → undefined m over 2 sites (gain undefined, needs ≥ 0.10), worst site growth undefined m (needs ≤ 0.30).
- **G2:** incomplete — bridge sites, G1 → G12 median |error| undefined → undefined m (gain undefined), worst growth undefined m.
- **G3:** KEEP — median |error| 0.73 → 0.508 m over 8 sites (gain 0.223, needs ≥ 0.10), worst site growth 0.105 m (needs ≤ 0.30).
- **G2 on G3 (P3):** DROP — bridge sites, G3 → G32 median |error| 0.605 → 0.661 m (gain -0.056, needs ≥ 0.10), worst growth 0.056 m.
- Median signed error: A +0.73, G1 +1.15.

Chart: `fast-errors.png`.
