# EXP-2026-141 Red Clay + joining river plan (RT_JOIN 01479000:1000), corridor cap 3000 m, ds 3 (TEST) (plan only, not scored; no model level compared with anything)

Made 2026-12-18T13:05:32.715Z by `plan141.mjs` with RT_PEAKREF=peaks-139.json (rt3/build.mjs opt-in, as EXP-2026-119), RT_JOIN=01479000:1000, RT_BACKWATER_DS=3.
EXP-141 checks: does not qualify; joining river WHITE CLAY CREEK NEAR NEWARK, DE (01479000), junction 1461 m below the gauge, its side west (crossBack 0, cut by main 0), edgeLow by side {"main left":7546,"main right":117,"joining right":950}, joining half-width max 3022 m, outlet lidar 0.12 m NAVD88.
High-flow set = direct measurements at or above Q2/2 + EXP-139 stage 1's counted peaks (no qualifier, 0.5-2 x Q2); the scatter rule is not applied to peaks.

| id | name | P1 | reason | cells | max half-width (m) | edgeLow | widened | corridor (km²) | steps (m³/s) | simulated (h) | GPU estimate (h) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 01480015 | Red Clay Creek at Stanton | pass |  | 19.9 M | 3034 | 8613 | 2761 | 15.65 | 170.2, 88.1, 45.6 | 30.0 | 2.21 (1.6-3.56) |
