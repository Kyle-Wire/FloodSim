# Cycle 2 bridge geometry check: findings (9 Dec 2026)

CPU only, no GPU, no network. Inputs: the built "C2 <site> G3" projects, their scored G3 runs (max_wse grid and
gauge_cells.json), and the cached Overpass answers in .cache. Scripts: `geom.mjs` (README.md and geom.json) and
`side-median.mjs` (side-median.json). The question was whether the bridge-site gauges sit on the upstream face of a deck,
where the water backs up.

1. **The four bridge-site gauges are all downstream of their deck, not on its upstream face.** Gauge minus deck chainage:
   MN +15 m, WV +78 m, NH +24 m, TN +4 m. The reading cells are all downstream at WV (56 of 56) and TN (200 of 200). At MN
   (24 up, 4 under, 35 down) and NH (8 up, 5 under, 44 down) they straddle the deck.
2. **Straddling does not move the reading.** The scorer takes the median of the wet cells within 50 m. Its top-step level,
   recomputed from gauge_cells.json, matches the scored level to within 1 cm at every site. Keeping only the downstream
   cells changes it by −0.026 m (MN), −0.063 m (NH) and −0.033 m (AL). The upstream cells sit 0.4–0.7 m higher, but they
   are a minority and the median ignores them.
3. **The model does pond water behind some decks.** Head drop across the deck (top-step water surface one bankfull width W
   above it minus one W below it), against the bed-slope drop over 2W: MN 0.75 vs 0.10, NH 0.47 vs 0.08, NY 0.79 vs 0.41.
   WV (0.08 vs 0.13), TN (0.02 vs 0.05), AL (−0.01 vs 0.04) and PA (0.02 vs 0.06) show no extra head. So the MN and NH decks
   constrict in the model, but their gauges read below the deck, out of that backwater.
4. **NY is the one gauge inside a deck's backwater.** Its gauge is 83 m upstream of the Fish Hatchery Road deck, and all
   58 reading cells are upstream. The deck holds about 0.38 m more head than the slope accounts for (0.79 − 0.41). That
   is a candidate for part of NY's +1.12 m error, untested.
5. **So bridge position does not explain the +0.5 to +0.7 m left at MN, WV, NH and TN.** This agrees with G32 (scour below
   the deck made it 1–3 cm worse). Whatever holds those four high is at or below the gauge, not upstream of a deck.
6. Side notes:
   - The OSM query in src/ingest.js fetches only `way["highway"]`. Railway bridges are never fetched, although the parser
     would keep them. No DEV site here needs one, but a rail deck on a stem would be invisible to G2 and to the culvert
     and bridge cuts.
   - The NHD stem runs 28–60 m from the gauge at MN, WV, NH, PA, CA and CO, so the stem line is not the wet channel there.
     Water levels sampled on the stem need a radius of about W/2.

Not done: ground-truthing deck widths, abutments or embankment heights; testing the NY backwater (for example a deck
opening check, or G3 with the NY deck cut).

## P4: NY with its decks opened (G34 = G3 + openDecks 30), 9 Dec 2026

Run "C2 04276842 G34" 2026-12-09_113303 (FloodSim b4c7ec6). The log reads "Decks opened (cycle 2 G4): 3 decks over the bankfull
channel, 511 cells lowered to the channel ground within 30 m, 434 m³ removed". Roughness is the same as G3 (57,513 cells).

| | G3 | G34 |
|---|---|---|
| site error, high flow (m) | +1.12 | +1.12 |
| scorer high biasM / RMSE (m) | 1.097 / 1.099 | 1.097 / 1.098 |
| gauge level, steps 1/2/3 (m) | 67.882 / 67.611 / 67.403 | 67.882 / 67.611 / 67.403 |
| water 1 W above / below the Fish Hatchery Rd deck (m) | 66.65 / 65.86 | 66.49 / 65.95 |
| head drop across that deck (m; slope alone 0.41) | 0.79 | 0.55 |

7. **Opening the decks works locally but does not reach the gauge.** The extra head at Fish Hatchery Rd fell from 0.38 m
   to 0.14 m. The largest change in the whole domain was −1.9 m at the Middle Road deck (chainage 315). But the gauge,
   83 m upstream of the deck on a 1.35 % slope, sits about 1.2 m above the deck's backwater, so its level did not move
   by even 0.1 mm at any step.
   NY's +1.12 m is therefore not the bridge. As at the four bridge sites, the cause is at the gauge's own reach.
   `C2_VARIANT=G34 C2_PROBE=04276842 node geom.mjs` writes geom-G34.json.
