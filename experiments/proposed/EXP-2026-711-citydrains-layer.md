# EXP-2026-711: cityDrains sees city basins delivered through the drawer layer  (short proposal, T0)

Model / component: run checks (benchmarks/compound/verify.mjs)   Owner (thread): Core cycle 4 (with compound, who added the
check in PR 89)   Date: 2026-12-16   Status: Proposed   Flood type: shared (ponding, compound)
Disclosure: written with the change, from ponding's EXP-210 note; no saved run is read here.
1. **Question.** Ponding EXP-210: PLUVCB-S1-e108, -S1-gunhill, -S1-linden and -S2-linden fail `--want cityDrains` though
   their drawer layers hold the city counts (94 / 77 / 94 / 94), because the check reads only summary.utilityData. Can
   the check prove the layer's inlets ARE the city basins, not only count them?
2. **Prediction.** The layer's inlets, written in the form the app hashes the city's ({lon, lat, system, type}, unset
   keys dropped, one point per grate), give the city build's own inlet hash (e.g. Linden ace8ad16) when imported in the
   same order, and the order-free hash matches the box-basins file otherwise. A count match alone never passes.
3. **Test.** T0, `node tests/run-verify-tests.mjs` (synthetic): city data passes as before; a layer equal to the city
   passes against the city hash; no reference fails and says so; one moved basin fails; reversed order passes on the
   order-free hash; grates count. Then ponding reruns its saved runs on THE-COW:
   `verify.mjs <run> --want cityDrains --city <fresh city build of the box>` or `--city-points <box basins file>`.
4. **Pass line.** All synthetic checks pass and nothing that passed or failed before changes (no layer = old path).
   Ponding's rerun is its own result; if a layer misses the city hash both ways, the run stays "synthetic or unknown".
5. **Cost.** Seconds.

## Result (append only, never edit the lines above)
16 Dec 2026 ~03:20Z, cloud CPU: **PASS (synthetic).** 8 of 8 checks in tests/run-verify-tests.mjs. The CLI reads the run
folder's `infrastructure.geojson` (saved with every run) and takes `--city`, `--city-hash` or `--city-points`. Limits:
utilityData records only the in-order hash, so a layer imported in another order needs `--city-points`; a layer whose
inlets carry a utility `system`/`type` other than NYC's unset ones would need those keys mapped. Not changed: the app's
summary (adding a layer hash to utilityData would change every drainage fingerprint). Next: ponding reruns its 4 runs.

## A1 (16 Dec 2026, Core cycle 5): --city-points fixed (tool bug reported by ponding)
Ponding's EXP-210 re-check: `--city-hash` passes its 4 layer runs; `--city-points` failed them all because it read
p.lon/p.lat and the saved `box-basins.json` files are raw NYC Open Data records (the_geom, longitude, latitude), so it
hashed 94 empty points (088300cd at both E108 and Linden). A hash of raw records could never equal the app's hash anyway
(the app's form carries system and type, in its own order). Fix: `--city-points` now matches by POSITION, not hash
(`matchPoints`: distinct layer inlet places vs city basin records read by `recordLonLat` from lon/lat, longitude/latitude,
the_geom or GeoJSON; pass when every layer place is within 1.5 m of a city basin and every city basin within 1.5 m of a
layer place). `--city-hash` / `--city` unchanged. tests/run-verify-tests.mjs: 6 new checks (raw forms, order, a 5 m move
fails, a missing basin fails, records with no position fail), all pass. Not yet run on ponding's saved files (on THE-COW).
