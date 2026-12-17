# EXP-2026-318: does the drain path damp the tide at the Beach 35 pocket? (SWMM-alone forecast for 305)  (short proposal, T2)

Model / component: build B network heads at J225 / J216 under the tide   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Done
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
17 Dec 2026 ~03:15Z, from the EXP-316/317 H runs (G identical to 0.00 cm). **UNDAMPED (pass line's first branch).**
- A3 (Inwood 19 Apr 2026, peak 1.542 m 01:54Z): J225 peak 1.532 m at 01:55Z (1.0 cm under, 1 min late); J216 1.552 m
  (1.0 cm over). J225 reaches its ground 1.136 m at 00:22Z (tide 00:21Z) and the sensor wet level 1.263 m at 00:41Z
  (tide 00:40Z), 6 min before the observed 00:47Z onset (prediction 5-20 min early: held).
- Six fresh tides: J225 deficit -0.4 to +0.1 cm (all <= 3 cm); peak lag -10, +4, +6, +1, +34, -3 min: 5 of 6 within
  10 min (the 34 min one is 2025-06-11, a flat-topped peak where the timing of a 1 mm maximum means nothing).
- Read: with no surface the pipes put the full tide at the Beach 35 grates, 1 min behind the bay. In the GPU run only
  grate capacity and the 2D spread can keep the pocket under the bathtub's 13.0 in, so 305's (b) is a test of the
  grates. EXP-305 A5 sharpened its forecast (onset 00:41Z +- 10 min; peak 11.0-13.0 in, best 12.0; (b) 20 %).
- Limit: SurDepth 30 m keeps every junction pressurised (no spill), so the heads above ground are a ceiling, not what
  a coupled run would hold once water leaves the grates.
