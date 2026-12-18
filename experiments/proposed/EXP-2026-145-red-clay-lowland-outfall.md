# FloodSim/EXP-2026-145: Red Clay floodplain area that lets the lowland drain (free outfall where the fill hits the pad)

- Owner: river thread (pin C). Tier T2 for the build and CPU checks; GPU stages are T4 and wait on Kyle's own typed approval
  with caps. Bucket TEST for Red Clay 01480015 (unspent; no model level read or compared here). Follows EXP-2026-144 item 4,
  where Red Clay did not qualify: 746 ring points within 1,000 m of the gauge (along the river) sit on ground ~1.8-3.2 m,
  below the 6.79 m flood level, ~3 km east of the channel, where the reach fill stopped at its 3,000 m pad: the Red Clay
  floodplain there runs on into the White Clay / Christina tidal lowland. A wall there stores water that would really go on
  down to the lowland. Kyle (16:31Z via coordinator, and 21:26Z typed): "do whatever we need", "as much time as needed".

## Why a free outfall and not a held tide level
The fill's level there (6.79 m) is the Red Clay section's level carried 3 km sideways; the real water surface there falls
toward the Christina. The lowland's own level is the tide, 0.97 m NAVD88 at MHHW (NOAA 8540433, as EXP-2026-142). Where the
ground at the cut is above that, the tide never reaches the cut, so a held 0.97 m level and a free outfall (sink cells, the
app's original polygon edge) are the same boundary: water that gets there leaves at the rate the ground lets it. The model
then works out how much really goes that way, instead of the plan assuming 0 % (a wall) or all of it (the fill).

## Rule (pushed before any run)
1. **Change C, app (opt-in; unset = EXP-2026-144 as is).** Hidden input `polySinks`: a JSON list of [lon, lat] points. With
   `polyEdge: wall`, cells outside the polygon within 30 m of a listed point stay open as sinks (free outfall, booked as
   outflow, the same sink the default `polyEdge: sink` uses everywhere); every other outside cell is a wall. Logged once with
   the sink-cell count. Same mask and sink arrays to both solvers.
2. **Change D, builder (opt-in; unset = as now).** rt3/build.mjs `RT_AREA_OUTFALL=pad` (with RT_AREA=fill): every ring point
   inside the box on ground below its nearest section's level where the fill stopped at the pad (EXP-144 A1 (a), any s, main or
   joining stem) becomes a `polySinks` point (every 3 m along the ring). Reported: count, ground range, nearest straight-line
   distance to the gauge, metres of ring.
3. **Switch-off.** RT_AREA_OUTFALL unset: Pennypack, Sicklerville and Red Clay plans equal EXP-144 A1's (cells, ringLow);
   polySinks unset gives the same solver inputs as EXP-144; `npm test` passes.
4. **Plan, CPU, Red Clay only**, EXP-144's Red Clay env plus RT_AREA_OUTFALL=pad, nothing else tried. Qualifies on EXP-144
   item 4's checks with ringLow counting only pad-cut points NOT made outfalls (so 0 by construction), plus: (a) every outfall
   point's ground above 0.97 m (else a held tide would differ from a free outfall: stop, no clean test with this design);
   (b) no outfall point within 1,500 m straight-line of the gauge (the gauge must not sit on its own boundary); (c) <= 20 M cells.
5. **GPU stages, only after Kyle types the approval and cap:** timing; then the blind scored run with EXP-144 item 6's
   triggers unchanged (the outlet section under 90 % of the total inflow at any step is NOT SCORED: water that leaves by the
   outfall bypasses the outlet, and a gauge flow set from the gauge's own peaks would then be wrong) plus the outfall share
   reported per step. Independent verifier, EXP-124 band80; the gauge is spent then.
6. **Prediction (written first).** The plan qualifies (ground at the cut 1.8-3.2 m > 0.97 m; cut ~3 km from the gauge). On the
   GPU, the outfall takes < 5 % of the inflow at the low step and 5-20 % at the top step (170 m³/s); 40 % that the top step
   trips the 90 % outlet trigger, which would make Red Clay "no clean test exists" with this design (and a real finding: at
   high flow Red Clay spills to the lowland above the gauge).

## Result (append only)

### 18 Dec 2026, CPU (run FLOOD-PHL-20261218-0023 at 7233aec; same as -0022 at f6145e5; outputs 793da56; 0 GPU)
- Item 3 switch-off PASS (42 lines): the three EXP-144 A1 plans equal their filed versions with RT_AREA_OUTFALL unset;
  EXP-144's own switch-off identical; rating tests and npm test (65 suites) pass.
- Item 4 Red Clay outfall plan: NOT QUALIFIED. 746 outfall ring points (2,238 m), nearest 3,196 m from the gauge (b PASS),
  but ground -0.12 to 6.61 m: (a) FAIL, part of the outfall edge is below the 0.97 m MHHW tide, where a free outfall and a
  held tide differ. Per item 4(a): stop, **no clean test with this design**; Red Clay stays unspent. The prediction (ground
  1.8-3.2 m) was wrong: the first 20 points reported in EXP-144 were not the lowest. A held tide level along that edge (stage
  cells on the polygon edge, new app work) is the design this points to.
