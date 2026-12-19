# FloodSim/EXP-2026-149 (amended, A1): do bridges squeeze the model's creeks? (T1, CPU, DEV)

Proposal: experiments/proposed/EXP-2026-149-gauge-bridge-ground.md @ 9975211. Run FLOOD-PHL-20261219-0038 (`ana149.py`).
-0035 and -0036 failed on script errors (creek line too short for the weir; unnamed creek in OSM); -0037 gave the same numbers
before the three-way false step was added. No new model run, no GPU, no gauge read. It reads the saved solver ground and the
saved water grids of the four DEV runs. **Not blind:** an unscripted preview came first. Everything below is modelled.

**Verdict: no lead under A1's pass line.** It needs a false head step >= 0.3 m at the gauge's own control at >= 2 sites, or
>= 50 % of e at one site.

| Site, crossing | m below gauge | bed hump | width at bed + 1 m, under / beside | wet area lost | head step, top flow | false step, 3 estimates |
|---|---|---|---|---|---|---|
| Pennypack, Rhawn St | -98 | 0.22 m | 28 / 26 m | 24 % | 0.04 m | -0.10 to 0.01 m |
| Pennypack, trail bridge | 34 | 0.04 m | 22 / 28 m | none | 0.03 m | -0.08 to 0.00 m |
| Pennypack, Welsh Rd | 586 | 0.23 m | 26 / 24 m | 36 % | 0.15 m | -0.05 to 0.05 m |
| Red Clay, W Newport Pike | -5 | 0.54 m | 12 / 18 m | 19 % | 0.18 m | -0.03 to 0.06 m |
| **Red Clay, Mitch Rd** | 68 | 0.14 m | **10 / 16 m** | **47 %** | **0.37 m** | **0.07 to 0.24 m** |
| Manasquan, Hospital Rd | 911 | -0.01 m | 26 / 26 m | 64 % (floodplain) | 0.08 m | 0.02 to 0.05 m |
| **Sicklerville, Williamstown Rd** | -35 (upstream) | 0.52 m | section too flat to read | 99 % | **0.61 m** | **0.52 to 0.61 m** |

Crossings further down are in `out/exp149.json`.

- **Red Clay, Mitch Rd.** At 170 m3/s the false part is 0.07-0.24 m, at most 44 % of that step's e (0.54 m) and 39 % of the
  median e (0.62 m). At 46 m3/s the step is 0.11 m, all explained by friction, yet e is largest there (0.86 m). So the pinch
  cannot explain the bias at low flow. It may add up to about 0.2 m at high flow.
- **Sicklerville, Williamstown Rd.** The model's ground does dam the creek. But the crossing is upstream of the gauge point in
  the model, so it is not the gauge's control and does not count for the pass line. It raises modelled water about 0.6 m
  upstream of the road: a product fault to fix in its own right.
- **Pennypack and Manasquan.** No bridge holds the water up by more than about 0.05 m (Garden State Parkway up to 0.10 m,
  1.9 km below the gauge).
- **Red Clay's mapped weir** (OSM way 330564121, 2.17 km below along the creek line, on White Clay Creek). The model ground has no
  sill: 0.166 m above, 0.156 m at the line, 0.145 m below; water drops 0.07 m over 60 m. Adding a weir would raise water.
- **Deck removal and crossing list.** `openDecks` and `channelN` are unset in all four runs, so the deck-removal path did not
  run. The build's crossing list has no entry within 30 m of any of these bridges. The build cut fills under mapped bridges
  (1 Pennypack, 2 Red Clay, 1 Sicklerville), but its saved record does not say which bridges.

## Method

- Creek line: OSM waterway, continued from Red Clay into White Clay Creek. Sections every 2 m, +-80 m wide (so widths cap at
  160 m). The bed is the lowest cell within 15 m of the line. Deck footprint: OSM line +-6 m (road, rail) or +-2.5 m (path).
- "Beside" = 30-60 m either side, leaving out cells under other decks. Head step = water 30 m above minus 30 m below the deck.
- False step, three ways, each minus what a real opening would give (Yarnell, K 1.05, 10 % pier blockage):
  (1) head step minus friction from the local slope; (2) the same with the mean slope of the 2 km below the gauge;
  (3) energy loss of the model's pinched area, (Cc + Ce)(Vb2 - V02)/2g, with Cc 0.3 and Ce 0.5.
- The coefficients and the pier blockage are assumed, not from a source opened here. A real deck touching the water would add
  real backwater and make the false part smaller; deck heights were not available.
- Water levels are max_wse (the highest step) and final depth (the last step). The middle step is not saved.
- At Red Clay the two bridges are about 70 m apart, so their 30-60 m windows are close to each other.

Charts: `out/exp149-<site>.png` (model only). OSM data (c) OpenStreetMap contributors, ODbL. No Google Earth data was used.
