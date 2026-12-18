# FloodSim/EXP-2026-141: Red Clay with White Clay Creek, a two-inflow lowland plan (stage 1, CPU plan only)

- Owner: river thread (pin C). Tier T1 (CPU, plan only, no solver, no level compared with anything). Bucket TEST (Red Clay
  01480015 stays unspent: nothing here reads a model level or compares one with a measurement).
- Approval: Kyle, decision card 18 Dec 2026 12:57Z, "Plan the lowland model now" (card text: "I write a CPU-only plan for a
  White Clay plus Red Clay box with two inflows and check if it fits under 20 M cells, no GPU"). No GPU in this experiment.
- Follows EXP-2026-140 (no wider single-river box qualified: edgeLow 5,088-7,568, the Red Clay floodplain joins the White Clay /
  Christina lowland below Stanton).

## Rule (pushed before any run)
1. **Change (opt-in; unset leaves the build unchanged).** `RT_JOIN=<USGS id>:<up m>` in rt3/build.mjs adds a joining river: its
   NLDI stem from its own gauge down to the first point it shares with the main stem below the main gauge; a corridor on its
   reach from <up m> above the junction to the junction, by the same rules as the main one (side scan to the cap, smoothing, reach
   fill seeded from both channels, low-side widening). Its level: the main stem's level at the junction, carried up the joining
   reach at its own lidar slope (least squares over the 2 km above the junction). Its low points count in edgeLow. The ring is the
   union of both corridors (rt2/corridor.mjs `more`, unset = unchanged); the box takes both and gets a second cut at the joining
   reach's inflow section, on a box side of its own. Plan only: the second cut is not snapped to the app grid, and the joining
   river has no flows yet.
2. **Switch-off checks (CPU, before the plans are read).** (a) With RT_JOIN unset, Red Clay's plan at cap 1500 equals the filed
   EXP-2026-140 plan140-cap1500 (15.8 M cells, edgeLow 5148), and Pennypack 01467048 equals its filed plan (2,377,364 cells,
   edgeLow 0). (b) corridorRing with no `more` returns the same ring as before (checked in the cloud on 20 random corridors:
   identical; a planted join adds the expected area).
3. **Plans, fixed order.** Joining river: White Clay Creek, USGS 01479000 (the planner stops if the site name does not say White
   Clay), up 1,000 m (as Red Clay's own cut). Tried in this order: cap 1500 ds 3; cap 1500 ds 5; cap 2000 ds 3; cap 2000 ds 5;
   cap 3000 ds 3; cap 3000 ds 5 (ds = RT_BACKWATER_DS). All six are run for the record. The first that **qualifies** is the plan:
   P1 pass as EXP-117 (<= 20 M cells, all P1 faults clear), edgeLow <= 1,000 over both reaches (Manasquan scored clean with 499),
   the joining inflow on a box side of its own with nothing crossing back over either cut. No other value is tried. If none
   qualifies, Red Clay is "no clean test exists" with this design, and the thread stops there.
4. **Reported for each plan (no pass rule):** cells, edgeLow by reach and side, junction chainage, the joining reach's widest half,
   the lidar surface at the outlet section (NAVD88; under ~1 m the outlet sits in tidal water and a stage 2 needs a tide boundary),
   and a picture of the ring, box, both stems and the low points.
5. **Not in this experiment (stage 2, a new proposal, Kyle's typed approval for GPU):** the joining river's flows for each Red Clay
   step (concurrent 01479000 flows scaled by drainage area), a second steady inflow in the app (opt-in), the app-grid snap of the
   second cut, the structure check (c) on the joining reach, the timing run and a scored run. The EXP-139 exam is untouched here.
6. **Prediction (written first).** The junction is found within 2.5 km below the gauge. The joined box cuts the main reach's
   low edge sharply (the White Clay side is now inside), but the lowland below the junction (Churchmans Marsh toward the Christina)
   stays low: most likely no plan qualifies, failing on edgeLow along the lower joined reach or on cells over 20 M. If one
   qualifies, it is cap 2000 ds 3 at 17-20 M cells. The outlet lidar is under 1.5 m.

## Result (append only)

### 18 Dec 2026, stage 1 (run FLOOD-PHL-20261218-0003, commit 2091eee, outputs 75720b8, ~75 s CPU, 0 GPU h)
- Switch-off (2a) PASS: Red Clay at cap 1500, RT_JOIN unset = plan140-cap1500 (15,801,731 cells, edgeLow 5148); Pennypack =
  filed plan (2,377,364 cells, edgeLow 0). (2b) passed in the cloud before the run.
- Joining river found: WHITE CLAY CREEK NEAR NEWARK, DE (01479000); junction 1,461 m below the gauge; its cut on the west side,
  crossBack 0, cut by main 0.

  | cap / ds | P1 | cells | edgeLow | main left | main right | joining | outlet lidar (m NAVD88) |
  |---|---|---|---|---|---|---|---|
  | 1500 / 3 | pass | 9.1 M | 4994 | 4254 | 343 | 397 | 0.12 |
  | 1500 / 5 | pass | 11.5 M | 5545 | 3487 | 1687 | 371 | -0.31 |
  | 2000 / 3 | pass | 12.0 M | 5821 | 5100 | 210 | 511 | 0.11 |
  | 2000 / 5 | pass | 15.1 M | 6811 | 4646 | 1662 | 503 | -0.32 |
  | 3000 / 3 | pass | 19.9 M | 8613 | 7546 | 117 | 950 | 0.12 |
  | 3000 / 5 | fail (over 20 M) | 23.2 M | 7257 | 5018 | 1335 | 904 | -0.31 |

- **Outcome under item 3: none qualifies (edgeLow 4,994 to 8,613 vs 1,000). Red Clay = "no clean test exists" with this design.
  No GPU, no level read; the gauge stays unspent.** The outlet sits at about sea level in every plan (tidal water).
- Prediction scored: junction within 2.5 km right (1,461 m); "no plan qualifies" right; outlet under 1.5 m right. The fail is
  edgeLow on the main reach's left (east) bank, not cells.
- Post hoc, information only (does not change the outcome): edgeLow counts every section side, and in a joined corridor many
  section sides lie inside the union ring (picture: project files flood-river/exp141-red-clay-two-river-plan.png). Counting only
  low points within 15 m of the ring boundary gives 743 / 765 / 1108 / 746 / 1149 / 608 for the six plans. So the counter
  over-states leaks for a joined corridor; whether the boundary count is the right measure would be a new rule, written before
  any build, together with a tide boundary at the outlet and a second steady inflow in the app (stage 2, Kyle's call).
