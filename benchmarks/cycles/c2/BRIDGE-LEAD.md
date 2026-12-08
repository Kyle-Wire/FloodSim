# Cycle 2 lead B1: rivers with a bridge at the gauge read high

Registered 8 Dec 2026 ~13:40 UTC. Written after NBI-1 (FloodSim PR 46) showed the gap and before any test of why.
Only DEV data is used. No model runs.

## What was seen (after the fact)
Of the 23 DEV rivers (RT-3 intermediate), 9 have an NBI road bridge 3-79 m above the gauge: NH, VA, WV, KY,
TN 03431060, MN, NE, MO and ID. Their median |error| is 1.07 m, against 0.52 m for the other 14. All 9 bridges are in
OSM, and RT-3 ran with bridge form losses off.

Caveats: ID's record at s = 11 m crosses a canal, not the Fall River. The stem-order bug (PR 46) means the sign of s
in `structures.json` must come from the fixed builder (`nbi-check-fixed.mjs`).

## Possible explanations (they predict different things)
- **H1, the bridge dams the flow.** Fill or a deck left in the lidar under the bridge raises the water above it. This
  predicts a step in the modelled water surface across the bridge and lidar ground under the deck higher than the bed
  on either side.
- **H2, the reading is taken in the pool.** The gauge's reading cells sit on the upstream side of the bridge, in its
  backwater. This predicts that the reading cells fall within the bridge's backwater reach.
- **H3, the missing form loss.** Adding F3's loss raises the water above a bridge. It would make a high reading
  higher, not explain it, so this is a check on direction, not a candidate fix.
- **H4, it is a coincidence.** Bridge-at-gauge sites are smaller or steeper streams, and those miss more anyway. This
  predicts that the gap shrinks when bridge sites are matched to others by drainage area.

## Step 1 (CPU, from outputs that already exist)
For each of the 23 DEV sites, from the RT-3 run folders on THE-COW (FloodSim-rt2) and the lidar:
- `fill_h`: the median lidar ground under the OSM bridge, minus the median bed within 30 m up and downstream.
- `ws_step`: the modelled water-surface drop across the bridge at each step's steady time.
- `gauge_to_bridge`: the distance from the gauge reading cells to the bridge, and which side they are on.
- `area`: the drainage area (NLDI).

These go into the compressor as bridge terms (gridzip-lab, the FLOOD_C2 term set) alongside `area`.

## Pass line (fixed now, before any of the above is computed)
B1 becomes a cycle 2 fix track only if **both** hold:
1. Across the 23 sites, `ws_step` at the bridge nearest above the gauge (0 where there is none) ranks with |error| at
   a partial Spearman ρ ≥ 0.40, controlling for log drainage area.
2. Pairing each of the 9 bridge sites with the non-bridge site nearest in log drainage area (without replacement),
   the paired median |error| gap stays ≥ 0.30 m.

If (1) holds but (2) fails, B1 is reported as confounded and dropped. If (2) holds but (1) fails, the gap is real but
not the water-surface step. H2 is then checked: are the reading cells in the bridge pool on ≥ 6 of 9 sites? Only then
is it a reader fix, not a bridge fix. Every outcome is written up, nulls included.

**B1-A1 (8 Dec ~13:50 UTC, before computing anything).** If a run folder does not keep a water surface per step, `ws_step`
is taken on the run's maximum surface (ground plus max depth), and that is noted next to the result. The pass line is
unchanged.

## Step 1 result (8 Dec ~14:00 UTC; THE-COW CPU, script C:\Users\kylew\b1-bridge\b1-bridge.mjs)
**PASS by the line as written, but weakly, and not for the reason the line was aimed at.**
- **(1) Partial Spearman of ws_step against |error|, controlling for log area: 0.431 (needs ≥ 0.40).** This comes from
  the bridge yes/no split. The plain yes/no gives 0.454. Within the 9 bridge sites, ws_step against |error| is ρ −0.03.
  With the reach's normal fall removed from ws_step (two 30 m reaches), partial ρ falls to 0.13, which would fail.
  Variant B (any OSM road or rail bridge from −100 to +10 m) gives 0.27.
- **(2) Area-matched pair gap: 0.533 m (needs ≥ 0.30).** The median of the pairwise differences is 0.675 m. The MO and
  VA pairs are poor matches (log-area gap 1.7-1.9).
- **H1, the bridge dams the flow, is not supported.** fill_h is −0.01 to 0.17 m, so the lidar shows no fill or deck
  under the bridges.
- **H2, the reading is taken in the pool, is not supported.** The reading cells sit downstream of the bridge at 8 of 9
  sites, 2-70 m below it; at MO they are under the deck.
- **H4, coincidence, is not supported.** The area-matched gap holds.
- **Reading.** Rivers with a gauge just below a bridge read high, and the modelled backwater at the deck does not
  explain it. A new hypothesis, **H5**, comes out of this result and is not tested: the scour hole or constricted
  section just below a bridge is under water that the lidar cannot see, so the model's bed at the gauge is too high.
  It joins the F1b channel-carve line of work.
- Compressor terms: gridzip-lab `FLOOD_C2` (`bridge_at_gauge`, `bridge_ws_step`, `bridge_fill`, `scour_below_bridge`).

| site | bridge | fill_h m | ws_step m | gauge to bridge | area km² | abs error m |
|---|---|---|---|---|---|---|
| 010965852 NH | yes | 0.06 | 0.23 | 23 m downstream | 124 | 1.23 |
| 01672500 VA | yes | 0.00 | 0.17 | 16 m downstream | 1023 | 2.13 |
| 03202750 WV | yes | −0.01 | 0.08 | 70 m downstream | 326 | 1.22 |
| 03307000 KY | yes | 0.00 | 0.02 | 6 m downstream | 487 | 2.06 |
| 03431060 TN | yes | 0.00 | 0.03 | 24 m downstream | 242 | 0.82 |
| 05063398 MN | yes | n/a | 0.53 | 14 m downstream | 492 | 0.64 |
| 06836500 NE | yes | 0.17 | 0.06 | 12 m downstream | 935 | 0.31 |
| 06923250 MO | yes | 0.00 | 0.03 | under the deck | 976 | 1.04 |
| 13047600 ID | yes | n/a | 0.23 | 2 m downstream | 873 | 1.06 |

The other 14 sites have no bridge (ws_step 0). Their abs error: RI 3.72, PA 0.18, AL 0.51, TN 03565500 0.53,
NY 1.57, WI 0.24, IA 0.04, ND 0.54, SD 0.37, OK 0.85, CO 0.29, WY 0.54, UT 0.53, CA 0.36.

n/a: the NHD line is offset from the channel there, so no stations fall under the OSM deck.
