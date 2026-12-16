# EXP-2026-117: Which Northeast DEV rivers pass the RT-3 screens? (short proposal, T1, CPU, no solver, no level vs model)

Model / component: river level range (test set)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Active
Champion commit: main ea6fae7   Candidate: none   Flood type: river   Region: northeast-1 + vd-river-ne
Moves: Gate B/C of philadelphia-pa, camden-nj, nyc-ny .flood-river (which rivers can carry the level test). Approval: standing (T1, CPU, DEV, < 1 h).

1. **Question.** EXP-116 found 10 non-tidal in-region gauges. Before any GPU, which of a fixed list of 22 DEV sites (the 3 in-region
   DEV gauges plus every band DEV gauge within 5 km of a region box, `c5/inventory/gauges.json`) pass the unchanged RT-2/RT-3 rules:
   (a) metadata filters (5-400 mi², datum NAVD88, altitude accuracy <= 1 ft, method not M/N/R, not tidal); (b) the screen
   (`../screen.mjs` screenSite: >= 10 direct paired measurements since 2010, Q2 from >= 10 peaks, >= 3 measurements >= Q2/2,
   reference scatter <= 0.15 m); (c) the structure rule (`rt2/sites.mjs`: OSM dam/weir/lock/waterfall/culvert within 40 m of the stem
   from 1 km above to 5 km below, NID dam within 150 m; Overpass down = deferred, Geofabrik extract allowed); (d) P1 (`rt3/p1.mjs`:
   valid plan <= 20 M cells, no cross-back, stem enters within 20 m of the inflow point). Kills: "a Northeast level test can run on
   Northeast rivers" if fewer than 3 pass.
2. **Prediction (written first).** (a) 12-16 of 22 pass; (b) 7-11; (c) 4-7 (urban NJ rivers have many dams: Dundee, Beatties, Little
   Falls should drop); (d) 3-5, with Pennypack 01467048 among them; Bronx 01302020 drops at (c) (weirs in the Botanical Garden).
3. **Test.** T1 CPU on THE-COW (USGS Water Data API, NLDI, 3DEP; the cloud cannot reach them). New driver
   `benchmarks/cycles/c5/screen/screen.mjs` calls the existing functions unchanged on the fixed id list; writes `screen.json` (per site:
   which stage it failed and why; for passers the P1 plan summary: cells, half-widths, edgeLow, GPU estimate from RT-3 wall times by
   cells). DEV only. The screen reads measured levels only for its scatter test (as RT-2); no model level is compared with a measurement.
4. **Pass line.** GO to an EXP-118 GPU probe proposal (P2 + P3 at 2-3 sites) if >= 3 sites pass (d) and at least one of them is in
   Philadelphia or Camden County or within 5 km of their boxes. Otherwise the northeast river test needs a looser box rule (new proposal).
5. **Cost.** CPU, ~30-60 min on THE-COW (22 builds in plan mode). No GPU. Cheaper test: none (metadata needs the USGS API).

## Result (append only, never edit the lines above)
