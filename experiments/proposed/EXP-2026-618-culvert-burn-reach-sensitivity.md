# EXP-2026-618: How much does burning mapped culverts change tide reach across northeast-1?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1 (`philadelphia-pa`, `camden-nj`, `nyc-ny`).   Champion: none   Flood type: sea-level rise

Background. Bare-earth 1 m lidar sees an embankment, not the culvert under it, so the connected fill treats every road
or rail crossing of a tidal creek as a wall. That makes "reached" a lower bound where culverts are open and an upper
bound nowhere. The input-before-physics rule asks how large this input's effect is before any rule leans on it.

1. **Question.** With every NHD HR conduit (Connector 334, Underground Conduit 420, Pipeline 428) in the boxes burned to
   the lower of its end grounds (open, ungated), how much land reached at 2100 Intermediate changes per region, and
   which hollows flip? Two bounds: culverts closed (EXP-613/615 as run) and open (burned).
2. **Prediction.** Reached land at 2100 Int grows by 5-25 % in Philadelphia (Eastwick flips, +3.5 km² would be +65 %
   alone, so: Philadelphia +20-80 %), < 10 % in Camden County and NYC (NYC's low ground is bulkheaded shoreline, not
   creek valleys behind road fills).
3. **Test.** T0, cloud CPU: `reach1m.py --burn nhd` (new option; default off; the no-burn run must reproduce 613/615
   exactly). HU8s: 02030104, 02030202, 02030201 (NYC), 02040202, 02040201 (PHL/Camden) as needed by the boxes.
   Bucket: DEV.
4. **Pass line.** Informative either way. If any region's reach changes by more than 10 %, the report rule's channel-end
   flag becomes a per-address range (closed / open culvert) for that region; else the flag stays a caveat.
5. **Cost.** < 1 h cloud CPU. Standing approval (rule 9).

## Result (append only, never edit the lines above)
