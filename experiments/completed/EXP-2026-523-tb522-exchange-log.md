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

### Result (16 Dec 2026; TB523 13:53-14:08Z on THE-COW, replay on CPU 14:09Z): valid run; reading = loss inside SWMM (by raw replay continuity), with two flags for Core
Run: FLOOD-NYC-20261216-0004 (runs.py), project TIDE-edgemere-2025-10-30-TB523 = TB522's project files (name only), FloodSim boska2 0c26cfa (commit in summary 0c26cfa757e2), page setting exchangeLog=60 via FLOODSIM_URL_PARAMS (tools/batch.mjs adds it to the page URL as --param does; probe-run.mjs does not pass flags through). Gates as 522, all passed: .inp sha256 fe923cc1...c76 (build file byte-identical to TB522's), utility hashes faec1a20 / 31651a87, `--check --require utilities --param utilities=all` rc 0, cityDrains OK (472 / 12), summary settings.inputs.startStage true, drainage fingerprint 5f69264e (as TB522). As-run network.inp byte-identical to TB522's. GPU 924 s = 0.257 GPU h (cap 0.5); waited ~53 min in the queue behind a GPU browser EXP-417 left open. exp.py finish ran from the wrapper at once (done, 0.257 GPU h); queue claim released.
Run folder (for Core): C:/Users/kylew/sparc-scratch/compound-probe/exp523/projects/TIDE-edgemere-2025-10-30-TB523/runs/2026-12-16_090805_Compound-replay-Existing-condi (copies in benchmarks/compound/results/exp523/run/; exchange.json 1,780,881 bytes, 1,480 rows every 60 s).

Validity: SWMM continuity +4.613 % (TB522 +4.613 %, difference 0.000, line 0.5 %), combined +0.0864 % (TB522 +0.0864 %), exchange.json present: VALID. Logging changed no physics: sensor A5 peak 14.37 in at 20:01:04Z (TB522 14.37 in at 20:01:12Z, line +-0.05 in), onset 18:42:08Z (18:42:06Z), A5 series max |diff| 0.000 in over 150 common records.

Replay (`node benchmarks/core/exp713/replay.mjs <run>/network.inp <run>/exchange.json <run>/swmm_report.rpt --start-stage`, 7 s, output replay-TB523.json):
| | external inflow ML | external outflow ML | initial ML | final ML | continuity |
|---|---|---|---|---|---|
| coupled run (rpt) | 5.918 | 5.429 | 2.449 | 2.552 | +4.613 % |
| SWMM-alone replay | 6.154 | 5.669 | 2.449 | 2.552 | **+4.44 %** |
Replay's own corrected figures: shaft-corrected +4.267 %, fully corrected (edge half -441 m3) -0.859 %; lateralNetM3 218.9.

Reading (section 4): replay +4.44 % is within +-1 % of the run's +4.61 % (difference -0.17 %), so by the stated line the loss is **inside SWMM**: Core chases it node by node. Prediction (55 %): right. Flags for Core, not part of the reading: (1) the replay puts in 236 m3 more external inflow (and takes out 240 m3 more outflow) than the coupled run, so the replay's inputs are not an exact copy of the coupled lateral flows (60 s log rows vs the coupler's 2 s exchange?); the residual is nearly unchanged; (2) the replay's "fullyCorrectedPct" (-0.86 %) would fall within +-2 % of zero; the line was read on SWMM's raw continuity (errorPct), and which figure the line means is Core's call. Files: benchmarks/compound/results/exp523/.
