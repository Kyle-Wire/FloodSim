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
12 Dec 2026. Data: THE-COW commit df53dae (`benchmarks/cycles/c3/controls/`, ~6 CPU min, SPARC Live Flood--river-exp105.log rc=0;
OSM read from the NY Geofabrik extract and, for the other 22 gauges, one OSM API map call per stem box, not Overpass; NBI + OSM
crossing screen in place of the Stream Crossings DB). All four sources answered at all 23 gauges.
- Flags among the six (CA, SD, CO, WI, UT, RI): **1** (CA, "flume" in the station name). Needed ≥ 4.
- Flags among the 13 others: 0 (limit ≤ 2).
- No OSM weir/dam/lock_gate/waterfall, no man_made=weir and no NID dam within −50..+200 m at any gauge. NBI lists only bridges.
**FAIL.** Mapped structures do not mark the gauges where the DEM sits below the water. The guarded carve is not re-scored.
Post hoc (not a test): a road crossing with no bridge tag sits at +9 m below RI (a likely culvert or low crossing) and at +2/+18 m
at MO/OK (which NBI calls bridges); none at SD, CO, WI, UT. Cycle 2 also found no bed rise > 0.12 m in the DEM below any gauge, so
neither maps nor the DEM show these controls.
**Decision (per the pass line):** no map-based guard; the product keeps the stated bed range for unsurveyed rivers (P10 decision
stands). The carve stays a measured-only input. What is now known: the hidden bed is the flight-day water depth (predictable,
Manning ρ 0.70 with NWM flow, 0.79 with USGS flow); the obstacle is knowing where a natural control holds the gauge water up.
