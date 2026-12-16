# EXP-2026-209: does the city's own sewer-coupled flood map flood Wallabout where our box stays dry?  (short proposal, T0)

Model / component: street ponding at the sensor; off-box sewer capacity (H4-offbox)   Owner (thread): Improve street ponding for the Northeast (cycle 3)   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7 (no model run)   Candidate: none   Flood type (FloodSim only): Street ponding   Region: new-york-city-ny (northeast-1), capability new-york-city-ny.flood-pluvial

1. **Question.** Wallabout St/Throop Ave read 18.1 in on 30 Oct 2025; our model holds 6.7 in on FloodNet's datum (EXP-206)
   with 95 % of the surface catchment inside the box (EXP-208), and the box holds no city outfall (EXP-706 T0). The cycle-2
   suspect is the combined-sewer trunk: the real sewer is full from a sewershed far larger than the box, so street water
   cannot leave (or comes back up), while our box drains to free edge outlets. NYC DEP's Stormwater Flood Maps
   (NYC Open Data 9i7c-xyvv, 2024 release) come from a model that carries the whole city sewer network. If that model, with
   the real network, does not flood the corner either, a sewer-capacity fix inside FloodSim is unlikely to find 11 in there.
   Second question: is the DEP map a usable free baseline beside ours (rule: every score next to its baselines)?
   Kills H4-offbox at Wallabout (as the first thing to build) if DEP shows no flooding within 30 m of the sensor in both
   the Limited and Moderate current-sea-level maps.
2. **Prediction (written before the map is opened).**
   (a) Wallabout/Throop: DEP Limited (1.77 in/hr, current sea level) has a flooded polygon (any class) within 15 m;
       Moderate (2.13 in/hr) puts the corner in "deep and contiguous" (>= 1 ft).
   (b) Controls: Linden Pl/28th Ave (sensor 0 in on 30 Oct) has no DEP flooding within 15 m in Limited; Bell Blvd/Northern
       Blvd (11.1 in) does.
   (c) Of the 10 DEV sensors, 5-7 fall in Limited flooding.
   (d) Baseline read over every non-tidal FloodNet sensor installed before 30 Oct 2025: the median 30 Oct peak of sensors
       inside DEP Limited flooding (15 m) exceeds the median outside by about 4 in (2-8).
3. **Test.** T0 static, cloud, no FloodSim run. DEP Limited and Moderate (current sea level) layers read with pyogrio; each
   FloodNet point (kb2e-tjy3) gets the highest DEP class within 15 m and within 30 m. Peaks from aq7i-eu5q filtered to
   2025-10-30 (a DEV storm) before any row is read; a sensor installed before that day with no event row counts 0 in
   (it may have been offline: stated as a caveat, not corrected). Script `benchmarks/pluvial/diag/exp209/exp209.py`.
   The DEP map is a model, not a measurement: it is read as "what a full-network model says", never as truth.
4. **Pass line (fixed now).** H4-offbox SUPPORTED at Wallabout if Limited or Moderate has a flooded polygon within 15 m of the
   sensor; DROPPED as the first build if neither has one within 30 m (then the next step is the rain at Wallabout, H6).
   The DEP map EARNS a baseline row in the ponding score table if, in (d), the inside-minus-outside median difference is
   >= 3 in and its 90 % interval from a 1 km-tile cluster bootstrap (2,000 draws; tiles are the independent unit) excludes 0.
5. **Cost.** Minutes of cloud CPU, 0 GPU. Standing approval (rule 9: T0, CPU, under 1 h, DEV only). Licence: NYC Open Data
   terms; the map is used for DEV diagnostics only, never shown in a product (dataset id
   `nycdep.stormwater-flood-maps.nyc.2024`, to be added to the catalog from THE-COW).

## Amendment A1 (16 Dec 2026 ~02:45Z, before any feature was read)
The Limited (1.77 in/hr) layer is stored with FileGDB compression (CDF), which the open GDAL driver here cannot read; the
Moderate (2.13 in/hr, current sea level) and Extreme layers open. Changes, stated before reading: (a) and the Wallabout
support/drop test use Moderate current-sea-level only. Support needs Moderate flooding within 15 m; drop needs none within
30 m in Moderate (Limited is a smaller storm on the same network and cannot flood where Moderate does not, so the drop rule
loses nothing; the support rule becomes easier, which is disclosed). (b), (c) and the baseline (d) use Moderate in place of
Limited, same thresholds. The xlsx beside each layer is read only for the class legend.

## Result (append only, never edit the lines above)
### Result (16 Dec 2026, ~03:00Z, cloud; NYC Open Data read 02:50Z)
Outputs `benchmarks/pluvial/diag/exp209/` (exp209-rows.csv|json, exp209-summary.json), chart
`benchmarks/pluvial/figures/16-exp209-dep-map.png`. 351 FloodNet sensors installed before 30 Oct 2025, 302 non-tidal in 202
one-km tiles; 126 event rows that night.

| DEV sensor | 30 Oct peak, in | DEP Moderate within 15 m |
|---|---|---|
| Wallabout St/Throop Ave | 18.1 | deep (1 ft+), sensor inside the polygon |
| Bell Blvd/Northern Blvd | 11.1 | deep |
| Utica, Ocean Pkwy | 5.0, 4.5 | none (129 m away), deep |
| 51st Ave, Gun Hill, W 125th | 1.1, ~0, ~0 | deep |
| Linden Pl/28th Ave, 133rd St | 0, 0 | deep |
| E 108th St | 0 | none (420 m away) |

Wallabout's neighbours that flooded 6-17 in that night (Lee/Middleton, Walton/Marcy, Marcy/Hopkins, Wythe, Kent) all sit in
DEP deep polygons; so do three that read 0 (Harrison, Marcy/Flushing, Marcy/Ellery is nuisance).

**Pass line. Wallabout: H4-offbox SUPPORTED** (DEP's full-network model puts the corner 1 ft+ deep at 2.13 in/hr).
**DEP map as a baseline: does NOT earn a row** (both medians 0 in: most sensors were dry that night; difference 0.0 in, 90 %
interval 0.0 to 0.0). Post hoc, not a test: wet (>= 4 in) share 29 % in DEP deep, 3 % in nuisance, 15 % outside.
**Forecast:** (a) held (deep, not just any class). (b) Bell held; Linden MISSED (DEP floods it deep; sensor 0). (c) MISSED:
8 of 10, not 5-7. (d) MISSED (0, not ~4 in).
**What was learned.** A model that carries the whole city sewer floods Wallabout 1 ft+ in a storm about twice as intense as
30 Oct (peak hour ~1 in at Linden, EXP-A6). That is consistent with the off-box trunk being the limit, but weak evidence:
DEP floods most FloodNet sites, because FloodNet places sensors where flooding is reported (selection), and it floods Linden
and 133rd, which stayed dry. So DEP's map cannot rank sites for us and is not a baseline; it only says a full-network model
can make Wallabout deep. Next most informative step: EXP-2026-210 (real-drain rebuild with the city-data check) and then a
bounded trunk-head replay at Wallabout (EXP-2026-211), which says how high the off-box head must stand to give 18 in.
