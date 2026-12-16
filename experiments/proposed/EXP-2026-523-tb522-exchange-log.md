# EXP-2026-523: Beach 35 TB522 rerun with the coupler exchange log, for Core's SWMM-alone replay (where are the ~390 m3 lost?)  (short proposal, T3)

Model / component: FloodSim coupled 2D + SWMM books   Owner: compound (runs it for Core EXP-2026-713 A2)   Date: 16 Dec 2026   Status: Approved (coordinator 16 Dec 12:58Z, ref "coordinator approval 16 Dec 12:58Z, compound thread"; TB only, cap 0.5 GPU h)
Champion: TB522 (startStage on; SWMM continuity +4.61 %, combined +0.086 %)   Candidate: the same run + `--param exchangeLog=60` (Core fkopqq 90a5825, merged into boska2 821232e; logging only)   Flood type: compound   Bucket: DEV (30 Oct 2025, already spent in 520/522)   Region: new-york-ny (gate D)

Why this and not a lighter test: CPU reconstruction from the saved 522 outputs (EXP-522 post-hoc section) rules out the edge half (-4 m3) and caps the shaft term at <= 85 m3. Core's zero-step native check says startStage books correctly. What remains (~390 m3 lost in TB) can't be told apart without the time-resolved lateral inflows, and the saved runs keep totals only. No CPU route gives them.

1. **Question.** Is TB's ~390 m3 loss inside SWMM itself, or in the coupled exchange books? Core's replay (`benchmarks/core/exp713/replay.mjs ... --start-stage`) runs SWMM alone on the logged inflows and outfall levels.
2. **Prediction.** The rerun reproduces TB522: SWMM continuity +4.61 % +- 0.2 % and peak at the sensor 14.37 in +- 0.05 in. Logging changes no physics. I expect the replay to reproduce the loss within +-1 % of +4.6 %, meaning the loss is inside SWMM. Reason: inflow totals already reconcile (inlets 2,632 + stage backflow 3,287 = SWMM external inflow 5,918 m3), so the books gap sits on SWMM's outflow/storage side. Weak confidence (55).
3. **Test.** T3, THE-COW GPU, one run. Use TB522's project with no other change, at boska2 HEAD (contains 90a5825). Gates as 522: .inp sha256 fe923cc1...c76, utility hashes, `batch.mjs --check --require utilities --param utilities=all` rc 0, cityDrains, startStage true in the summary. Run with `--param exchangeLog=60`; exchange.json must be written (if missing: stop, no rerun). Then the CPU replay on THE-COW.
4. **Pass line (fixed now).** The run is valid if its SWMM continuity is within 0.5 % of TB522's +4.61 % and exchange.json exists. Read: replay within +-1 % of the run's continuity = loss inside SWMM (Core chases it node by node). Replay within +-2 % of zero = loss in the coupled exchange books. Anything between = report both, no reading. A run that isn't valid gets no reading and no second GPU run.
5. **Cost.** ~0.26 GPU h (TB522 915 s). Cap 0.5 GPU h, stop at 0.5. Replay: CPU, minutes.

## Result (append only, never edit the lines above)
