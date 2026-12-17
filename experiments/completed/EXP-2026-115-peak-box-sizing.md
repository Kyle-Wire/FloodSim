# EXP-2026-115: How wide must each test box be to hold a flood peak? (short proposal, T1, CPU sizing)

Model / component: river test boxes (RT-3 builder)   Owner: Improve river flooding, cycle 2   Date: 16 Dec 2026   Status: Done (FAIL)
Champion commit: main ea6fae7   Candidate: none (builder option only)   Flood type: river

1. **Question.** EXP-114 failed because RT-3 boxes are cut for the highest *measured* level (~1-2 × Q2), and flood peaks
   spill out their sides (PA lost 30 %). Kyle OK'd wider boxes with more GPU (12 Dec 20:11Z). Before the T4 proposal: for each
   DEV gauge with a clean flood peak, how big a box holds that peak, does it fit the app's 20 M cell limit (MAX_FINE), and
   what GPU time does it imply?
2. **Prediction (written first).** Sizing level = observed peak stage + 1.0 m (the model's median high bias +0.54 m plus margin),
   run through the builder's existing corridor rules (scan to level + 1.5 m, widen sides below level + 0.5 m). Of the 14 gauges
   with an unqualified peak ≥ 2 × Q2 (EXP-112), 9-12 fit under 20 M cells; boxes grow 1.5-4× in cells; PA 01452000 and WV
   03202750 widen enough that their sides stand above the sizing level (edgeLow empty). Total GPU for one peak step per gauge,
   scaled from RT-3 wall times by cells × simulated hours: 15-30 GPU h.
3. **Test.** T1, CPU on THE-COW (3DEP DEM, NLDI), no model run, DEV only. `rt3/build.mjs --plan` with a new opt-in
   `RT_SIZE_LEVEL=peak+1.0` (hTop replaced by the gauge's highest unqualified ≥ 2 × Q2 peak stage from c4/peaks/peaks.json, + 1.0)
   and `RT_STEPS` = that gauge's peak flows. Per gauge: boxCells, maxHalfWidthM, edgeLow count, widened, corridor km²,
   and GPU estimate = its RT-3 run wall time × (new cells / old cells) × (new simulated h / old simulated h).
4. **Pass line (go to the T4 proposal).** ≥ 8 gauges fit under 20 M cells with edgeLow empty at the sizing level. Fewer → the
   flood-flow test is limited to those that fit, and the T4 proposal says so (no test with < 6).
5. **Cost.** CPU, ~1-2 h wall on THE-COW (14 builds in plan mode; DEM windows grow). No GPU. Cheaper test considered: none
   (the cloud cannot read 3DEP).

## Result (append only, never edit the lines above)
16 Dec 2026 ~01:40Z, THE-COW CPU (plan only), commit 9124d01 (`benchmarks/cycles/c4/sizing/`, opt-in `RT_SIZE_LEVEL` in rt3/build.mjs).
**FAIL: 3 of 14 fit with edgeLow empty (needed 8; predicted 9-12, wrong).** Fit: PA 01452000 (half 376 m, est 0.47 GPU h),
WV 03202750 (994 m, 0.22 h), CA 10265150 (442 m, 0.46 h). The other 11 reach the builder's 1,500 m half-width cap and still
have low edges 1.3-11 m below the sizing level: at a flood peak + 1 m the water spreads across the whole valley floor. Cells
stay under 20 M (max 19.1 M) only because the cap stops them, so my 15-30 GPU h figure was moot (all 14 as capped: 20.9 h).
Also found: 9 of the 14 filed RT-3 plans already had low edges at their own measured level, and edgeLow 0 did not stop EXP-114's
leaks (the check reads ground 0.5 m above the sizing level, not the model's water surface).
Per line 4: no flood-flow T4 with fewer than 6 gauges. The range keeps its "checked near bankfull flows" label.
What would reopen it: boxes that hold a whole valley (half-widths of 2-5 km) need either a coarser grid (4 m cells: 16× fewer
cells, but a different configuration from the one the range was measured on) or a raised cell limit; both are new proposals.
