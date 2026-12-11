# Flood cycle 2 fast loop, 2026-12-11T18:41Z

Error = mean model-minus-measured level over the high-flow measurements, m. A = RT-3 configuration A (no carve).

| Site | State | bridge | A | G1 | G12 | G3 | G32 | G13 |
|---|---|---|---|---|---|---|---|---|
| 05063398 | Minnesota | yes | +0.64 | — | — | +0.48 | +0.48 | +0.42 |
| 01452000 | Pennsylvania |  | +0.18 | — |  | -0.04 |  | -0.49 |
| 010965852 | New Hampshire | yes | +1.23 | — | — | +0.74 | +0.76 | +0.56 |

- **G13 (G3 + G1 flight-day carve, gauge-reach):** DROP — median |error| 0.477 → 0.493 m over 3 sites run (gain -0.016, needs ≥ 0.10), worst site growth 0.451 m (needs ≤ 0.30).
- **G13F (G3 + carve at the lidar-day flow, P7):** DROP — median |error| null → null m over 0 sites run (gain null, needs ≥ 0.10), worst site growth null m (needs ≤ 0.30).
- **G36 (G3 + surveyed bed at the gauge, P8 diagnosis):** DROP — median |error| 0.477 → 0.381 m over 3 sites run (gain 0.096, needs ≥ 0.10), worst site growth 0.052 m (needs ≤ 0.30).
- **G36S (G36 along the stem snapped to the lidar channel, P9):** KEEP — median |error| 0.477 → 0.199 m over 3 sites run (gain 0.278, needs ≥ 0.10), worst site growth 0.157 m (needs ≤ 0.30).
- **G135 (G13 carving only hydro-flattened stations, P6):** DROP — median |error| null → null m over 0 sites run (gain null, needs ≥ 0.10), worst site growth null m (needs ≤ 0.30).
- Reproduction (main at CO vs RT-3 A): not run (A —, main —).
- **G1:** incomplete — median |error| undefined → undefined m over 0 sites (gain undefined, needs ≥ 0.10), worst site growth undefined m (needs ≤ 0.30).
- **G2:** incomplete — bridge sites, G1 → G12 median |error| undefined → undefined m (gain undefined), worst growth undefined m.
- **G3:** KEEP — median |error| 0.637 → 0.477 m over 3 sites (gain 0.16, needs ≥ 0.10), worst site growth -0.14 m (needs ≤ 0.30).
- **G2 on G3 (P3):** DROP — bridge sites, G3 → G32 median |error| 0.607 → 0.617 m (gain -0.009, needs ≥ 0.10), worst growth 0.018 m.
- Median signed error: A +0.64, G1 —.

Chart: `fast-errors.png`.
