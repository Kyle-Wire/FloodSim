# EXP-2026-117: Which Northeast DEV rivers pass the RT-3 screens? (short proposal, T1, CPU, no solver, no level vs model)

Model / component: river level range (test set)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Done (NO-GO)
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
16 Dec 2026 ~03:15Z, THE-COW CPU (~2 min), commit 67843fe (`benchmarks/cycles/c5/screen/`; Overpass never asked, structures from the
local Geofabrik NJ/PA/NY extracts through rt4's site(), whose rule() is byte-identical to rt2's; no registered RT file written; no run id,
because THE-COW has no CHI tools/os yet; Live log Flood--river-exp117.log ends ALL_DONE).
**NO-GO: (a) 14, (b) 7, (c) 3, (d) 2 (needed 3 at (d)).** Predicted 12-16 / 7-11 / 4-7 / 3-5: (a) and (b) hit, (c) and (d) one low.
- (a) drops: 4 Passaic sites over 400 mi², 3 on NGVD29 (Hutchinson, Saddle at Lodi, Rahway at Springfield), Peckman 4.45 mi².
- (b) drops: the binding one in the region. Five fail on fewer than 3 direct measurements at or above Q2/2: Cobbs 0, Pennypack 1,
  Neshaminy 1, Saddle at Paramus 2, Rahway 2; Third River has 9 direct (10 needed), Beaver Dam Brook 0. Urban Northeast gauges are
  almost never measured near bankfull. Pennypack prediction wrong (dropped at (b), not a passer).
- (c) drops: Bronx (waterfall/weir 48 m, Twin Dams, 182nd St dam: prediction right), Hackensack (weirs at the gauge), N Br Rancocas
  (weir/dams within 100 m), SW Br Rancocas (culverts 1.7 and 3.4 km).
- (d): S Br Rancocas 23.4 M cells (over 20 M). Passers: Great Egg Harbor near Sicklerville 01410784 (camden-nj; 9.3 M cells, est.
  1.17 GPU h, 0.85-1.89) and at Folsom 01411000 (band 2.8 km; 16.8 M, est. 2.41 h, 1.75-3.88). Same river.
Per line 4 no EXP-118 GPU probe as written. Learned: the region's limit is the measurement record, not the box; the next cheapest test
is whether observed annual-peak stages (EXP-112 form) can stand in for near-bankfull field measurements at the (b) drops (EXP-2026-118).
