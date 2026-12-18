# FloodSim/EXP-2026-142: Red Clay + White Clay two-inflow model, stage 2 (CPU build and checks; GPU only on Kyle's typed OK)

- Owner: river thread (pin C). Tier T2 (CPU: plan, flows, project, app setup check; no solver steps). Bucket TEST: Red Clay
  01480015 stays unspent (no model level is read or compared with a measurement in this stage).
- Approval: Kyle, decision card 18 Dec 2026 13:10Z, "Write stage 2, CPU only" (card: "New rule first: leaks counted on the real
  boundary, a tide level at the outlet, a second inflow in the app; build and check on CPU, then a GPU ask to you").
- Follows EXP-2026-141 (no plan qualified on the all-sides leak count; post hoc, on the ring boundary only, 608-1,149).

## Rule (pushed before any run)
1. **Changes (all opt-in; each unset leaves the build and the app unchanged).** rt3/build.mjs: `RT_JOIN_SNAP=1` puts the
   joining cut on the app's own grid (Revision 1, both sides settled in turn) and the joining inflow point where White Clay's
   stem crosses that side; `join.edgeLowRing` counts low points within 15 m of the ring boundary inside the box;
   `join.outletSide` = the box side nearest the main stem's downstream end; projectFor writes `steadyTest.inflow2` and the
   app's fixed outlet level when RT_JOIN_SCALE / RT_OUTLET_LEVEL are set. App: `steadyTest.inflow2 { at, scale }` (map.js
   steadyInflow, src/steady.js steadyInflow2; the fill flow is scaled too). Tests: `node tests/run-rating-tests.mjs` (parse).
2. **The plan.** EXP-2026-141's first plan in its fixed order, cap 1500 m with ds 3 (9.1 M cells), now snapped. It is used if:
   P1 faults clear; step flows equal the filed plan; cells within 2 % of it; **edgeLowRing <= 1,000** (the boundary count
   replaces the all-sides count for a joined corridor, written here before it is computed on the snapped plan); White Clay
   crosses its own app side within 50 m of the planned cut; nothing crosses back; the outlet side is neither inflow side.
   No other plan is tried. If it fails, Red Clay = "no clean test exists" with this design.
3. **White Clay's flow.** For each step (and the fill), White Clay gets scale × Red Clay's flow, scale = the median over the
   counted Red Clay peak dates (EXP-139's 25) of the daily-mean ratio White Clay 01479000 / Red Clay 01480015 (USGS daily values;
   at least 15 dates with both, else stop), times the drainage-area transfer (A at the joining cut / A at 01479000)^0.8
   (src/inflow.js areaRatioScale; the ratio must be 0.5-1.5, else stop). Flows only: no level is read.
4. **Outlet.** The outlet side is held at 0.97 m NAVD88: MHHW at NOAA 8540433 Marcus Hook (MHHW 27.82 ft, NAVD88 24.63 ft on
   station datum, epoch 1983-2001; CO-OPS datums API read 18 Dec 2026). The outlet section's lidar is 0.12 m (EXP-141), so the
   outlet is in tidal water. One fixed level; no tide cycle and no sensitivity run.
5. **CPU checks before any GPU.** (a) Switch-off: with every new variable unset, Red Clay and Pennypack plans equal their filed
   plans (as EXP-141 item 2a) and `node tests/run-rating-tests.mjs` passes. (b) build142.mjs: every item 2-3 check passes and
   the project carries inflow2 and the outlet level. (c) The app's setup on CPU (the EXP-139 build-log path, no solver steps):
   the log shows two river inflows (the second at White Clay with its scale) and the outlet held at 0.97 m on > 0 edge cells.
   Any fail stops stage 2 with "no clean test exists" for this design, unless it is a code bug (fixed and rerun, said so).
6. **Then the GPU ask to Kyle (not run here):** a timing run on this build (set-up + 2 fill h, as time139.sh) and one scored
   run, with caps from the timing (EXP-139 method, cap 1.5 x estimate), checked by c6/exp124/check.mjs (the outlet share is
   judged against the sum of both inflows) and scored by an independent verifier as EXP-139, pass line EXP-124 item 4 band80.
   If Red Clay scores, EXP-139's exam is decided on 2 sites as EXP-140 item 6 says.
7. **Prediction (written first).** The snapped plan keeps ~9.1 M cells and edgeLowRing 700-800 (EXP-141 post hoc 743). The
   White Clay scale is 0.9-1.8 (White Clay drains more land than Red Clay at Stanton). The outlet holds on > 0 cells. All
   checks pass and the GPU ask is about 1 to 1.5 GPU h for timing plus scored run together.

## Result (append only)

### 18 Dec 2026 (run FLOOD-PHL-20261218-0004, commit 8144ef9, outputs a95a176, ~30 s CPU, 0 GPU h)
- 5a switch-off PASS: Red Clay cap 1500 = filed (15,801,731 cells, edgeLow 5148); Pennypack = filed (2,377,364, edgeLow 0);
  `node tests/run-rating-tests.mjs` passes on THE-COW (cloud: `npm test` 65/65).
- 5b build142: PASS P1, step flows, cells 9.12 M, **edgeLowRing 725** (all sides 4994), no crossing back, 25/25 dates, area
  ratio 1.012. **FAIL** joining cut: White Clay never crosses its west app side (0 crossings). **FAIL** outlet side: the main
  stem's end is nearest the west side (519 m; south 741 m), the side White Clay enters by.
- Diagnosis (geometry, not a code bug): 1 km above the junction White Clay's NHD stem runs north (443872,4395119 to
  443884,4395290, UTM 18N), so the west side chosen for its cut runs alongside the river (the channel point used for the cut is
  ~57 m west of the stem), and the joined reach turns back west toward the Christina, so the outlet also lands on the west side.
- White Clay scale (flows only, recorded): median daily ratio 1.502 (0.604-2.655, n 25) x area 1.009 = 1.516.
- **Outcome under item 5: stage 2 stops; Red Clay = "no clean test exists" with this design. No project built, no app setup, no
  GPU, no level read; the gauge stays unspent.** EXP-139 exam unchanged.
- Prediction scored: cells ~9.1 M right; edgeLowRing 700-800 right (725); scale 0.9-1.8 right (1.52); "all checks pass" WRONG.
- What another design would need (not tried; a new rule): the White Clay cut where it flows across a box side (further up, or
  a south cut), and the box run on past the turn so the outlet leaves by the south or another side of its own.
