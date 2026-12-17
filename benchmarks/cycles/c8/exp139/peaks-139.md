# EXP-2026-139 stage 1: EXP-2026-118's annual-peak route on 5 nearby TEST gauges (plan only, not scored; no model level compared with anything)

Made 2026-12-17T20:44:00.287Z by `peaks139.mjs` (peakref.mjs copied; only the gauges, inputs and outputs changed). USGS annual peaks since water year 1990, no qualifier on flow or stage, with a stage; counted at 0.5-2 x Q2 (Q2 as EXP-117).
High-flow points = those peaks + the EXP-117 direct measurements at or above Q2/2. Then (c) structures and (d) RT-3 P1 exactly as EXP-117.
**The reference-scatter rule is not applied to peaks** (their flows come from the rating). The P1 plan is planSite unchanged, so it is sized and stepped from the direct measurements only.

Counts: >= 3 high-flow points 4, (c) 1, (d) 0. Deferred: 01480015.

| id | name | peaks counted | high-flow points | last stage passed | reason | P1 cells | GPU estimate (h) |
|---|---|---|---|---|---|---|---|
| 01475001 | Mantua Creek at Pitman | 12 of 15 | 13 | peaks | fails (c): NID dam at -285 m (Wadsworth Lake Dam (NJ00433, Mantua Creek, 20 ft, Recreation, 25 m off)); culvert at -187 m (Mantua Creek); dam at 2079 m (Bethel Lake Dam); NID dam at 2083 m (Bethel Lake Dam (NJ00406, Mantua Creek, 16 ft, Recreation, 1 m off)); culvert at 2084 m (Mantua Creek) | – | – |
| 01382385 | Pequannock River at Green Pond Junction | 0 of 0 | 0 | – | fails (peaks): 0 high-flow points (0 peaks + 0 direct; 3 needed) | – | – |
| 01379845 | Rockaway River at Dover | 30 of 34 | 31 | peaks | fails (c): culvert at -618 m (Rockaway River); culvert at -42 m (Rockaway River); culvert at 166 m (Rockaway River) | – | – |
| 01480015 | Red Clay Creek at Stanton | 25 of 32 | 27 | peaks | deferred (structures): no OSM extract for DE | – | – |
| 01408029 | Manasquan River at Allenwood | 25 of 33 | 26 | c | fails (d): build: 01408029: 1 direct measurements at or above Q2/2 (3 needed) | – | – |
