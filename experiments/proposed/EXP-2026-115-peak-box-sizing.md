# EXP-2026-115: How wide must each test box be to hold a flood peak? (short proposal, T1, CPU sizing)

Model / component: river test boxes (RT-3 builder)   Owner: Improve river flooding, cycle 2   Date: 16 Dec 2026   Status: Proposed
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
