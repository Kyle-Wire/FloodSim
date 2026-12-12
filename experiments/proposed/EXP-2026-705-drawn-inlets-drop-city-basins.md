# EXP-2026-705: a drawn inlet replaces every city catch basin (short proposal, T1)

Model / component: FloodSim / app network inputs (app/map.js makeNetwork, src/infra.js)   Owner: Core   Date: 12 Dec 2026
Found by: compound EXP-2026-510 (beach84 CR build, THE-COW FloodSim-cr508; record eyuo30 experiments/completed/EXP-2026-510-*.md)

1. **Question.** Why did adding one Street View-evidenced grate drop all NYC DEP basins (2w2g-fk3i)? T0 read:
   makeNetwork takes `lay.inlets` if the infrastructure layer has any, else linked, else utility: by design the layer
   REPLACES the city set ("catch basins and outfalls in the layer replace the linked / utility ones").
2. **Fix (off by default; off = same inputs as main).** `pickInlets(layer, linked, util, { add })` in src/infra.js; app
   checkbox `infraAddInlets`: drawn inlets are added to the linked or utility set; a drawn inlet within 2 m of a base
   one stands in for it. Outfalls keep the replace rule.
3. **Prediction.** Unit: drawing 2 inlets (one on a city grate) over 3 city basins gives 4 with add on, 2 with it off.
   The re-split side effects compound saw (pipe J93-J91 525 -> 600 mm, seven nodes 7.5 cm lower) are expected: the
   synthetic network re-sizes when the inlet set changes; with add on they shrink to what one extra grate causes.
4. **Pass line.** Unit checks pass; npm test passes. 5. **Cost.** CPU, minutes.

## Result (append only)
12 Dec 2026: PASS. tests/run-infra-tests.mjs: off 2 inlets (replace, as before); add 4 inlets, 1 replaced; nothing drawn
leaves the city set untouched. Recommendation: make `infraAddInlets` the default for buyer site-design edits (Kyle's call:
it changes product behaviour), since the replace rule silently drops real basins in NYC boxes.

Decision (12 Dec 2026 17:47Z): Kyle said yes to making it the default ("yeah sure", relayed by the coordinator). `infraAddInlets` is now ticked by default in app/map.html; unticking restores the replace rule; models with no drawn inlets are unchanged. Batch variants can still set `infraAddInlets=false`.
