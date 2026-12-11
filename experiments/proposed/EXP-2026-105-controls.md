# EXP-2026-105: Do mapped controls (weirs, flumes, dams, sills) mark the gauges where the DEM sits below the water?  (short proposal, T1, THE-COW CPU)

Model / component: FloodSim river, structures input   Owner (thread): "Improve river flooding under the new standard"   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: none (input diagnosis)   Flood type: River

1. **Question.** EXP-104: a gauge-free depth carve fails only where the DEM sits well below the gauge's water (D ≤ −0.5: CA, SD,
   CO, WI, UT, RI). Post hoc, CA is a flume and CO/SD were flagged for weir/flume controls. If mapped controls mark those gauges,
   "carve unless a control is mapped within 200 m below" is a gauge-free guard, and both the carve and a weir switch get a target.
2. **Prediction (before looking).** A control is mapped within 200 m downstream at ≥ 4 of the 6 (CA, SD, CO, RI surely; WI, UT
   unsure) and at ≤ 2 of the gauges with D > −0.35 (NH, VA, WV, TN ×2, MO, OK, ID, KY, MN, ND, NE, AL, PA).
3. **Test.** T1, CPU on THE-COW, the 23 DEV gauges only. Sources, each recorded per gauge: OSM waterway=weir|dam|lock_gate and
   man_made=weir (Geofabrik extracts, `FLOODSIM_OSM_DIR`), the USGS station name (flume/weir/control words), the NID dam inventory
   and the USGS stream-crossings database within 200 m downstream along the snapped stem. Gauge stage is not an input.
4. **Pass line.** Guard passes if it flags ≥ 4 of the 6 and ≤ 2 of the 13 others. Then the guarded Manning carve is re-scored as in
   EXP-104 (same rules) before any sandbox. Fail → no guard from maps; the product keeps the stated bed range.
5. **Cost.** Under 30 CPU min on THE-COW; no GPU.

## Result (append only, never edit the lines above)
