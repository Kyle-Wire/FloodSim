# EXP-2026-117 Northeast P1 screen (plan only, not scored; no model level compared with a measurement)

Made 2026-12-16T02:14:33.485Z by `screen.mjs`. 22 DEV gauges; screens applied in order: (a) RT-2 metadata, (b) screenSite + scatter, (c) structures (OSM from local Geofabrik extracts; Overpass not used), (d) RT-3 P1.
GPU estimate: RT-3 P3 wall time per 1 m cell per simulated hour, median of 14 filed RT-3 runs (range in brackets), x cells x hours.

Passing: (a) 14, (b) 7, (c) 3, (d) 2. Deferred: none.

| id | name | region | last screen passed | reason | P1 cells | GPU estimate (h) |
|---|---|---|---|---|---|---|
| 01302020 | Bronx River at Bronx Botanical Gardens | nyc-ny | b | fails (c): waterfall at 48 m; weir at 48 m; weir at 1123 m (Bronx Zoo Twin Dams); weir at 1125 m (Bronx Zoo Twin Dams); weir at 2387 m; dam at 2388 m (182nd Street Dam); culvert at 2392 m (182nd Street Dam Fish Passage); NID dam at 2396 m (Bronx River Dam (North) (NY01500, Bronx River, 18 ft, Recreation, 10 m off)); weir at 3734 m | – | – |
| 01389492 | Passaic River above Beatties Dam | vd-river-ne (0 km) | – | fails (a): drainage area 762 mi² (5-400) | – | – |
| 01475548 | Cobbs Creek at Mt. Moriah Cemetery | vd-river-ne (0 km) | a | fails (b): fewer than 3 at or above Q2/2 (0) | – | – |
| 01389890 | Passaic River at Clifton (Dundee Dam) | vd-river-ne (0 km) | – | fails (a): drainage area 805 mi² (5-400) | – | – |
| 01411000 | Great Egg Harbor River at Folsom | vd-river-ne (2.8 km) | d | passed P1 | 16.8 M | 2.41 (1.75-3.88) |
| 01301500 | Hutchinson River at Pelham | vd-river-ne (0 km) | – | fails (a): datum NGVD29 (NAVD88 needed) | – | – |
| 01465500 | Neshaminy Creek near Langhorne | vd-river-ne (4 km) | a | fails (b): fewer than 3 at or above Q2/2 (1) | – | – |
| 01388700 | Beaver Dam Brook at Lincoln Park | vd-river-ne (3.6 km) | a | fails (b): fewer than 10 direct (0) | – | – |
| 01391500 | Saddle River at Lodi | vd-river-ne (0 km) | – | fails (a): datum NGVD29 (NAVD88 needed) | – | – |
| 01389500 | Passaic River at Little Falls | vd-river-ne (0 km) | – | fails (a): drainage area 762 mi² (5-400) | – | – |
| 01465880 | Southwest Branch Rancocas Creek at Medford | vd-river-ne (0 km) | b | fails (c): culvert at 1681 m (Southwest Branch South Branch Rancocas Creek); culvert at 3410 m | – | – |
| 01378500 | Hackensack River at New Milford | vd-river-ne (3.1 km) | b | fails (c): weir at -139 m; weir at 0 m; weir at 237 m; culvert at 241 m (Hackensack River) | – | – |
| 01391102 | Saddle River at Paramus | vd-river-ne (3.9 km) | a | fails (b): fewer than 3 at or above Q2/2 (2) | – | – |
| 01467000 | North Branch Rancocas Creek at Pemberton | vd-river-ne (3.9 km) | b | fails (c): weir at 21 m; dam at 24 m; dam at 92 m | – | – |
| 01467048 | Pennypack Creek at Philadelphia | philadelphia-pa | a | fails (b): fewer than 3 at or above Q2/2 (1) | – | – |
| 01395000 | Rahway River at Rahway | vd-river-ne (2 km) | a | fails (b): fewer than 3 at or above Q2/2 (2) | – | – |
| 01389010 | Passaic River at Singac | vd-river-ne (0.5 km) | – | fails (a): drainage area 740 mi² (5-400) | – | – |
| 01394500 | Rahway River at Springfield | vd-river-ne (4.4 km) | – | fails (a): datum NGVD29 (NAVD88 needed) | – | – |
| 01410784 | Great Egg Harbor River near Sicklerville | camden-nj | d | passed P1 | 9.3 M | 1.17 (0.85-1.89) |
| 01392170 | Third River at Bloomfield | vd-river-ne (0 km) | a | fails (b): fewer than 10 direct (9) | – | – |
| 01465850 | South Branch Rancocas Creek at Vincentown | vd-river-ne (0 km) | c | fails (d): over 20 M cells | 23.4 M | – |
| 01389534 | Peckman River at Verona | vd-river-ne (0 km) | – | fails (a): drainage area 4.45 mi² (5-400) | – | – |
