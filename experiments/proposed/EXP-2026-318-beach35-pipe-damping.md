# EXP-2026-318: does the drain path damp the tide at the Beach 35 pocket? (SWMM-alone forecast for 305)  (short proposal, T2)

Model / component: build B network heads at J225 / J216 under the tide   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Proposed
Champion commit: 4225a4f   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (19 Apr 2026 numbers already in the 305 proposal; no new depth read)

1. **Question.** EXP-305 predicts the model sits between the observed 8.35 in and the bathtub 13.0 in. With no surface,
   do the pipes alone take the tide to the Beach 35 grates undamped (then only the grates and the 2D spread can hold
   the model under the bathtub) or do they lag and cut it?
2. **Prediction.** Undamped: J225 peak head within 3 cm of the Inwood peak (1.542 m) and its peak within 10 min of it;
   J225 head first reaches the sensor wet level (point lidar 1.212 + 2 in = 1.263 m) 5-20 min before 00:47Z.
3. **Test.** T2, from the EXP-316/317 runs (H and G) on the A3 window and the six fresh tides: peak deficit and lag of
   J225 and J216 heads against the outfall stage; on A3 also the time J225 crosses 1.263 m and its ground 1.136 m.
4. **Pass line (a forecast check).** "Undamped" if J225 deficit <= 3 cm and lag <= 10 min on A3 and on >= 5 of 6 fresh
   tides; "damped" if deficit >= 5 cm on A3. Undamped -> EXP-305 A5 lowers (b)'s chance (the GPU run then tests the
   grates, not the pipes). Damped -> A5 raises it. In between -> no amendment.
5. **Cost.** No new runs. Standing approval 12 Dec.

## Result (append only, never edit the lines above)
