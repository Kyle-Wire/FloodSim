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
16 Dec 2026 ~19:30Z, cloud CPU. `reach1m.py` with `BURN=<npz>` (new; burns a copy used only by the flood, `z.bin` stays
bare earth so land counts do not move) and `exp618_lines.py` (NHD HU8s 0203010x, 0203020x, 0204020x; 334 Connector,
428 Pipeline; no 420 in these HU8s). Unburned reruns reproduce EXP-613 and EXP-615 exactly. Summary
`results/exp618-burn-summary.json`.

**Under 3 % everywhere: the flag stays a caveat.** Only lines inside the low (≤ 4 m) domain can matter: Philadelphia /
Camden 39 of 1,351 connectors (67 of 1,854 with pipelines), NYC 6 of 472 (6 of 861). Land reached at 2100 Intermediate,
closed → open: Philadelphia 5.263 → 5.269 km² (both sets); Camden County 4.961 → 4.961 (connectors) / 5.102 (with
pipelines, +2.8 %); NYC 26.76 → 26.76. Today and 2050: NYC 3.10 → 3.16 and 7.54 → 7.73 (+2.5 %), the largest relative
change. Spot spills (Eastwick 2.33, south Delaware 1.92, Cooper mouth 2.04, Pennsauken 2.19, Staten Island east 1.96,
Broad Channel 1.83 m) do not move. Prediction wrong: Philadelphia did not grow 20-80 % (Eastwick did not flip, because
NHD maps no conduit through its rim, EXP-617). Reading: in these cities the buried creeks are storm sewers, which NHD
does not map, so "burn the mapped culverts" is not where the missing paths are. EXP-616/621 point to the same place:
pipes under the street.
