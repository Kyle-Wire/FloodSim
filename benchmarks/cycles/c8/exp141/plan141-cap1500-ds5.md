# EXP-2026-141 Red Clay + joining river plan (RT_JOIN 01479000:1000), corridor cap 1500 m, ds 5 (TEST) (plan only, not scored; no model level compared with anything)

Made 2026-12-18T13:05:17.268Z by `plan141.mjs` with RT_PEAKREF=peaks-139.json (rt3/build.mjs opt-in, as EXP-2026-119), RT_JOIN=01479000:1000, RT_BACKWATER_DS=5.
EXP-141 checks: does not qualify; joining river WHITE CLAY CREEK NEAR NEWARK, DE (01479000), junction 1461 m below the gauge, its side west (crossBack 0, cut by main 0), edgeLow by side {"main left":3487,"main right":1687,"joining right":371}, joining half-width max 1516 m, outlet lidar -0.31 m NAVD88.
High-flow set = direct measurements at or above Q2/2 + EXP-139 stage 1's counted peaks (no qualifier, 0.5-2 x Q2); the scatter rule is not applied to peaks.

| id | name | P1 | reason | cells | max half-width (m) | edgeLow | widened | corridor (km²) | steps (m³/s) | simulated (h) | GPU estimate (h) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 01480015 | Red Clay Creek at Stanton | pass |  | 11.5 M | 1534 | 5545 | 1952 | 7.91 | 170.2, 88.1, 45.6 | 44.2 | 1.87 (1.36-3.02) |
