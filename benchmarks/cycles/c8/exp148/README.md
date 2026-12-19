# FloodSim/EXP-2026-148: channel n from land cover, Red Clay's "raised strip", cross-check map (T1, CPU, DEV)

Proposal: experiments/proposed/EXP-2026-148-channel-n-and-red-clay-strip.md @ f366fe5. Runs (THE-COW, CPU only):
- FLOOD-PHL-20261219-0028: `grid148.mjs` reads each project's solver bed, n, mask, the 1 m NLCD class grid, and the build's
  stream-crossing list, on SwiftShader.
- -0030: `ana148.py` for (A) and (B). Run -0029 failed on a summary-count bug and was fixed.
- -0032: `map148.py` builds the map layers. Run -0031 failed on a short-segment bug and was fixed.
- `osm148.py` lists the OSM ways near a point from the Geofabrik Delaware extract on THE-COW (ODbL).

Observed levels come from the verifier residual tables, so there was no new USGS read. No GPU was used.

## (A) Which n do the channel cells carry? T1 Manning with channel n 0.035 / 0.045

"Channel cells" means the gauge-section strips within W_bf/2 of the section low (W_bf from EXP-146). The floodplain is
unchanged. The slope is set so the run's own n gives the model's level.

| Site | NLCD class of the channel cells, n | e (m), per step | drop at 0.035 (m), share of e | drop at 0.045 (m) |
|---|---|---|---|---|
| Pennypack | 22 developed, low: 0.045 | 1.52 / 1.44 / 1.35 | 0.21-0.23 (15-16 %) | 0 (already 0.045) |
| Red Clay | 22/23 developed: 0.045-0.05 | 0.86 / 0.61 / 0.54 | 0.04-0.10 (8-12 %) | ~0.01 |
| Manasquan | 90 woody wetlands: 0.10 | 0.28 / 0.20 / 0.20 | 0.50-0.53 (new e -0.24 to -0.33) | 0.35-0.37 (new e -0.08 to -0.17) |
| Sicklerville | 21 developed, open space: 0.04 | 0.25 / -0.09 | ~0 | ~0 |

**Verdict against the pass line: (A) fails.** The line needs ≥ 50 % of e at ≥ 2 of Pennypack, Red Clay and Manasquan without
going below -0.3 m. Only Manasquan meets it, at n 0.045. The prediction ("forest or woody wetland n at the section") holds
at Manasquan only. At the other three gauges the section cells sit in a developed NLCD class, likely the road bridge or the
cleared gauge site, so their n is already 0.040-0.05.

**Post hoc, along the reach.** The map's channel_n layer samples n every 50 m along the modelled streams. On the lowest
cell within 6 m of each OSM line, n ≥ 0.07 ("forest-like") on this share of segments:

| Site | forest-like share | mostly |
|---|---|---|
| Pennypack | 76 % | woody wetlands, 0.10 |
| Red Clay | 61 % | emergent / woody wetlands, 0.07-0.10 |
| Manasquan | 90 % | |
| Sicklerville | 100 % | |

The level at a gauge depends on the friction of the reach below it, not only on its own section. A one-section test cannot
see that. The proposal's GPU path is the existing `steadyTest.channelN 'bankfull'` switch, with no new code. Using it is
Kyle's call on a card.

## (B) Red Clay's "raised strip" (EXP-147, about 1.2 km below the gauge, UTM 18N 444729, 4395523)

It is **not a crossing**. It is an artefact of the EXP-147 path. At the highest step the least-cost wet path cut straight
across a flooded bend, over the terrace by the water works (OSM man_made=water_works, 41 m away). The 2 m "strip" is the
bank between two arms of the channel, flooded about 1.6 m deep at that step. See `out/exp148-redclay-strip.png`.

What is near it:
- OSM, within 400 m: the Red Clay Creek line 28 m away; a footbridge 209 m away; the Northeast Corridor rail bridges
  290-300 m away. There is no bridge, culvert, dam or weir on the strip.
- The build's crossing list: the nearest entry is a rise on Back Channel 137 m away. Red Clay Creek itself has no entry.
- Lidar points: none are cached on THE-COW for this spot. I fetched none.

What still stands from EXP-147 (ii):
- The flat water surface 500-1000 m below the gauge is still there. It has a 0.7 m bed drop.
- An OSM weir (way 330564121) lies about 2.1 km down the path.
- The flat reach and the weir are drawn on the map. Each needs a closer look along the real channel line, not the
  least-cost path.

## Cross-check map, `map/` (for Kyle; the viewer is built elsewhere)

Each site has a `<site>.geojson` (WGS84; lines simplified to about 5 m). Every feature carries layer, label, source and kind
(model / observed / mapped). Each site also has a `<site>-summary.json` with e, the gauge-section n, and the step drops.

Layers:
- gauge
- area (the polygon, and the box)
- outlet (outlet cells, the held edge where present, or the outlet section where the warm-up has none)
- inflow
- channel_n (50 m segments with n, NLCD class and forest_like)
- structures (OSM bridges over water, culverts, dams and weirs, plus the build's closed crossings, rises and culverts)
- concerns (EXP-147 flat reaches, the Red Clay path artefact, and build rises with ponding > 0.3 m)
- wse_profile (every 100 m along the EXP-147 path)

| File | Size |
|---|---|
| 01467048.geojson | 95 kB |
| 01480015.geojson | 227 kB |
| 01408029.geojson | 69 kB |
| 01410784.geojson | 60 kB |

**Aerial photos** (Kyle OK 19 Dec 17:34Z; run FLOOD-PHL-20261219-0033, `aerial148.py`): `map/<site>-aerial.jpg` (USGS The National Map USGSImageryOnly, public domain; 2400 px long side, Web Mercator, model box + 200 m) with `<site>-aerial.json` (lon/lat bounds S W N E, source URL, service). The service reports no per-image date.

Caveats:
- The channel cells are found by snapping to the lowest cell near the OSM line.
- Every profile is the highest step only (max_wse).
- The held edge is derived from the mask.
- OSM data (c) OpenStreetMap contributors, ODbL.

## Review sheet for Kyle (`review/`, run FLOOD-PHL-20261219-0034, `review148.py`)

`review/review-<site>.png` is one page per site. It shows only the spots that need a human look at the aerial photo, each with
one plain question: at the gauge (a bridge? how wide is the creek?), the flat-water reaches, the OSM weir, and the blocked
streams. Spots are ordered by priority. `review/<site>.geojson` holds the same spots, and `review/review.json` holds the
questions. Where the creek runs under tree canopy in the leaf-on photo, "can't tell" is a fine answer.
