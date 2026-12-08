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
