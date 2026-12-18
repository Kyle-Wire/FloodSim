# FloodSim/EXP-2026-143: Red Clay + White Clay, layout 4 (CPU plan, build and setup checks; GPU only on Kyle's typed OK)

- Owner: river thread (pin C). Tier T2 (CPU; no solver steps). Bucket TEST: Red Clay 01480015 stays unspent (no model level
  read or compared with a measurement here).
- Approval: Kyle, decision card 18 Dec 2026 13:37Z, "One more layout, CPU only" (card: "New rule first: White Clay cut where it
  crosses a box side, box run past the bend so the outlet has its own side; CPU checks, then a GPU ask").
- Follows EXP-2026-142 (boundary leaks 725 passed; White Clay ran north along its west cut, and the outlet fell on the same
  west side). Everything of EXP-142 not named here is unchanged (inflow2, snap, edgeLowRing, flows rule, outlet level 0.97 m).

## Rule (pushed before any run)
1. **Change (opt-in; unset = EXP-142).** rt3/build.mjs `RT_OUTLET_CUT=1`: the box is cut at the main stem 100 m above its
   downstream end, on the side the river runs toward there; that side is the held outlet side. Plans report `cutDot` and
   `outletDot` (the larger of |ux|, |uy| of the river's direction at each cut; 1 = straight across) and `cutByDirection`
   (White Clay's side is the one its own direction gives, not the fallback).
2. **Switch-off.** With RT_OUTLET_CUT unset, EXP-142's dry build gives the same plan checks as its filed build142.json; with every
   new variable unset, Red Clay and Pennypack equal their filed plans, and `node tests/run-rating-tests.mjs` passes.
3. **Plans, fixed order (cap 1500 m only):** ds 3 with White Clay's cut 1,000 / 1,500 / 2,000 / 2,500 / 3,000 m above the
   junction, then ds 5 with the same five. All ten run (dry) for the record; the first that passes every check is built:
   P1 faults clear and <= 20 M cells; step flows equal the filed EXP-141 plan; edgeLowRing <= 1,000; White Clay's cut on the side
   its own direction gives, cutDot >= 0.7; White Clay crosses its snapped app side within 50 m of the planned cut; nothing
   crosses back over either inflow cut; outlet cut with outletDot >= 0.7 and no stem beyond it; Red Clay, White Clay and the
   outlet each on a side of their own. No other value is tried. None passes: Red Clay = "no clean test exists", and this line
   of work stops (no fifth layout from this thread).
4. **Flows and outlet** as EXP-142 items 3-4 (median daily ratio on the 25 counted peak dates x area transfer at the new cut,
   0.5-1.5; outlet held at 0.97 m NAVD88, NOAA 8540433 MHHW).
5. **App setup on CPU** (no solver steps): two river inflows logged (the second at White Clay with its scale), the outlet held at
   0.97 m on > 0 edge cells. A fail stops here (a code bug is fixed and rerun, said so).
6. **Then the GPU ask to Kyle (not run here)**, as EXP-142 item 6: timing on this build, one scored run capped at 1.5 x the
   estimate, check.mjs with the outlet share judged against both inflows, independent verifier, EXP-124 band80.
7. **Prediction (written first).** ds 3 tries fail on the outlet (the joined river runs west or south toward the Christina there,
   onto White Clay's or a shared side); White Clay runs east across a west cut from about 2,000 m up. The first qualifier is ds 5
   with White Clay at 2,000-3,000 m, 12-18 M cells, outlet on the east side; 40 % that none qualifies.

## Result (append only)

### 18 Dec 2026, CPU stage (run FLOOD-PHL-20261218-0005, commit a63331d, outputs 2b6803a, ~90 s CPU, 0 GPU h)
- Item 2 switch-off PASS: EXP-142 dry build lines identical; Red Clay and Pennypack equal their filed plans; rating tests pass.
- Item 3, ten tries: only up 1500 / ds 3 and up 2000 / ds 3 pass every check; **the first, up 1500 m / ds 3, is the plan**:
  7.33 M cells, 29.6 h simulated, hold 355 min, edgeLowRing 326, Red Clay north / White Clay west / outlet south, cutDot 0.853,
  outletDot 0.964, White Clay crosses its snapped west side 1 m from the planned cut. Fails elsewhere: up 1000 and 2500 cut not
  by direction; ds 5 and up 2500-3000 at ds 3 have stem points beyond the outlet cut (4-12).
- Item 4: White Clay scale 1.516 (median daily ratio 1.502, n 25, range 0.604-2.655; area 233.5 / 230.8 km², k 1.009); White
  Clay steps 258.0 / 133.5 / 69.1 m3/s (fill 258.0). Outlet held at 0.97 m on the south side.
- Project "RT-3 01480015 A join tide" built (inflow2 x 1.516, outStage 0.97, outSide south).
- Item 5 not run: the app needs a WebGPU device before Run, and the inflows and outlet are set up only after Run. The setup
  check moves into the start of the timing run (GPU), which needs Kyle's typed approval.
- Prediction scored: "ds 3 fails on the outlet" WRONG (ds 3 passed, outlet south); "first qualifier ds 5 at 2,000-3,000 m" WRONG;
  cells 12-18 M WRONG (7.3 M). The 40 % "none" branch did not happen.

### A1 (18 Dec 2026 ~14:25Z, before the scored run; no level read): the item 5 outlet evidence
Timing run FLOOD-PHL-20261218-0007 (791 s wall, outputs 545b8ed) logged both inflows ("steady-flow test at Red Clay Creek" and
"second inflow at White Clay Creek: 1.516 x the steps"). time143.sh's outlet grep found 0 because the batch runner passes only
some app log lines and blanks metre values: the "Downstream level: ..." line never reaches the log. The run's own fill line
says "the river outlet held at # m on 318 edge cells", and the project holds outGauge '' / outStage 0.97 / outSide south, the
only source of a held level in a steady run with no tide. Item 5 is read as PASS on that evidence (a log gap in my runner, not a
model change). Timing: set-up 353 s, fill hour 1 315.2 s, hour 2 157.8 s, page load ~280 s. Estimate NEED ~6,200 s (29.6 h x
157.8 s + ~650 s set-up + 900 s block); 1.5 x NEED is over Kyle's scored cap, so CAP = 5,760 s; if it stops at the cap it is
filed as a paused partial and finished from its checkpoint (EXP-139 A3 path) only after Kyle types a raise.

### 18 Dec 2026, scored run (run FLOOD-PHL-20261218-0009, commit 313a696, outputs 95ce198; 5,236 GPU s; EXP-143 total 6,027 s = 1.67 of 2.0 GPU h)
- Filed 2026-12-18_110110, inside the 5,760 s cap (no resume). Fill 11.83 h settled; outlet held on 318 edge cells.
- check.mjs (unchanged): no triggers on Red Clay's own flow (outlet 99.1 / 102.3 / 104.1 % of Red Clay's step flow; gauge share
  1.000 / 0.999 / 1.000; steady; books gap -0.0024 %; frames ok, 934 readings). Rim wet > 5 cm: inflow 0, outlet 178, side 431.
- **check143 (item 6): NOT SCORED.** The outlet section passes 39.4 / 40.7 / 41.4 % of both inflows (5 % allowed).
- Both inflows went in (summary.json: steady 170.2 / 88.1 / 45.6, steady2 258.0 / 133.5 / 69.1 m3/s; fill 18.23 M m3 = both at
  the fill flow; step books inflow 16.37 M m3 = both), and 92 % of the water in left the box, so White Clay's water leaves by
  another way than the outlet section: the free edges (431 wet side rim cells, deepest 1.63 m at UTM 444843, 4394665) and/or the
  held south edge outside the section. Not looked into further (no level read).
- **Outcome: Red Clay NOT SCORED, no level read, the gauge stays unspent. By item 3 this line of work stops here (no fifth
  layout). The EXP-139 exam stays "no clean test exists" (Manasquan inside band80, 1 of 2 scored).**
- Prediction scored: GPU 1-1.5 h right (1.67 in all); the run was expected to score, WRONG.
