# EXP-2026-317: held-consistent start for gated tide outlets (G) — no sea water put behind shut flaps  (short proposal, T2)

Model / component: start state of tideGate outfalls (coupler startStages + held rule), SWMM alone   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Proposed
Champion commit: 4225a4f   Candidate: script-only variant, no src change   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV

1. **Question.** In EXP-312 H the books close only after a -459 m3 outlet-half term: startStage fills the outlet halves
   of the 32 gated outlets with tide, the held rule drops them to their invert at the second exchange and SWMM deletes
   that water (Core EXP-713 A2 mechanism). If gated outlets whose upstream node starts dry are opened at their invert
   (what the held rule will give them anyway), is that deletion only a start artefact, with nothing else changed?
   Kills "the held rule deletes running sea water" if G matches H everywhere but the start term.
2. **Prediction.** A3 window: G |edgeHalfM3| <= 30 m3 (S has 22), bookedPct -0.1 to -0.5 %, raw about -2 % (startJump
   still inside raw); J225/J216/J303 heads equal H within 1 mm; external in/out equal H within 0.5 %. Same on the
   EXP-316 tides.
3. **Test.** T2, cloud CPU, mode G in `benchmarks/tidal/c5/run316.mjs`: startStages as the coupler's, except a gated
   outfall whose upstream junction starts with < 0.01 m depth starts at its invert; then the held rule as H.
4. **Pass line.** On A3 and every 316 tide: (a) |edgeHalfM3 G| <= 50 m3; (b) |bookedPct G| <= 1 %; (c) heads at the
   three nodes within 1 cm of H at every 30-min trace point; (d) external inflow and outflow within 2 % of H. Pass =
   G is a default-safe start for Core to consider (ideas only; Core owns the coupler) and supplies P3 of EXP-305 A4.
   Fail on (c) or (d) = the deleted water mattered to the flow: report to Core, 305-r2 stays held.
5. **Cost.** Inside EXP-316's runs. Standing approval 12 Dec.

## Result (append only, never edit the lines above)
