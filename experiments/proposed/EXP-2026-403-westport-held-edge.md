# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-403
Model: FloodSim
Feature: held water-level edge (`stageHead`) and recorded river flows in replays (`replayInflow`), storm surge
Owner: thread "Improve storm surge flooding under the new standard"
Date: 11 Dec 2026
Status: Proposed

Flood type (FloodSim only): Storm surge
Champion commit: main c605000 (every switch off)
Candidate branch/commit: claude/project-thread-f9f6rh (stageHead and replayInflow from PR 65, e13503f; THE-COW worktree FloodSim-surge 2c5ad67)
Data buckets used: DEV only (Sandy marks 5966, 5967, 5968 at Westport CT-1371--1835; all Sandy elevations already read). No TEST or SEALED look.
Approval: needed, ~1.4 GPU h (coordinator range)
Independent verifier: a separate subagent reads `src/solver-cpu.js`/`src/kernels.wgsl.js` stageHead, `src/inflow.js` replayInflow, both summary.json files and the score files (not this summary) and writes its note under Results before the result is recorded.
SPARC Live log or card: `Flood--surge-exp403.log`

## 1. Problem
At Westport (tidal river, Saugatuck mouth) the Sandy replay with a sensor-level edge (variant S4) stood water 0.14 m above
the sea level held on the edge (3.26 vs 3.118 m), turning a 0.27 m low miss into a 0.15 m high one. It is FloodSim's
largest clean "transfer" error outside the Keyport wall (Stage 2, `benchmarks/surge/STAGES-1-4.md`).

## 2. Baseline
Westport S4 (commit 673b101, run 2026-12-10_183420): marks 5966 +0.151, 5968 +0.152 m (wet), 5967 dry (+0.12 at lidar
ground). Edge peak 3.118 m, edge speed up to 3 m/s. The replay also carried the app's automatic 10-year river inflow
(141 m3/s on the Saugatuck in a 7 mm storm; FASTLOOP P5).

## 3. Diagnosis
Confirmed: the held edge hands the model the level plus the inflow's velocity head (CPU sandbox P6; GPU parity
EXP-2026-402 PASS). Confirmed: a design-flood river entry was on in a dated replay. Unknown: how much of the +0.14 m each
explains at the real site.

## 4. Scientific Research
Bernoulli from still water: water entering at speed u stands u²/2g below the outside level (3 m/s gives 0.46 m, capped
at a third of the depth in the fix). Dazzi, Vacondio & Mignosa 2020 (Adv. Water Resour. 137) prescribe discharge at
subcritical inflow and level at outflow; FloodSim holds a level both ways, which is the setting where the velocity head
leaks in. Over-land attenuation (Grant & Cooker 2023, Coastal Eng. 183) is small for hours-long surges in boxes this
size, so it is not expected to offset anything here.

## 5. Competing Hypotheses
- H2a velocity head at the held edge: predicts S7 lowers 5966/5968 to near the edge peak. Falsified if the rise stays
  above 0.08 m with stageHead on.
- H2b design river inflow: predicts S6 (recorded flows) alone lowers the marks. P5 forecast says < 0.05 m because the
  marks sit on tidal water. Falsified (as a minor cause) if S6 moves them more than 0.05 m.
- H2c something else at the mouth (bed, bridge, edge gap): predicts neither switch removes the rise.

## 6. Predicted Outcomes (written before running)
- S6 (S5 + recorded flows): 5966 and 5968 move by less than 0.05 m from S5/S4 (+0.15 m stays above +0.10).
  Log names recorded flows; summary.json inflow peaks single-digit m3/s, not 141.
- S7 (S6 + stageHead): water at 5966 and 5968 within 0.03 m of the edge peak 3.118 m; errors from +0.15 to 0.00
  (range -0.03 to +0.03) (FASTLOOP P6). Edge level as total head within 0.02 m of 3.118.
- Unchanged: mark 5967 stays dry or within 0.03 m; mass books close within 0.3 %; edgeGaps report the same gaps.
- Secondary risk: stageHead lowers the edge level where the inflow is fast, so a box whose marks sit near the edge could
  read low. Checked later at Keyport (slow edges, expected < 0.03 m change) before any pin.

## 7. Historical Residual Screening
Stage 2 split (`benchmarks/surge/decompose.py`): sensor-edge transfer 2.9 in typical over 8 marks / 3 boxes; Westport is
2 of the 8. EXP-2026-401: mark noise ~1.3-2.4 in, so a 0.15 m (6 in) rise is well above the floor. No group-aware gate
claim is made from 3 boxes; this is a mechanism test at one site, not a lead from the table.

## 8. Test Plan
T4 on THE-COW, two runs of the existing project "Surge CT-1371--1835" with builder variants S6 then S7 (build.mjs
VARIANTS), each scored by `benchmarks/surge/score.mjs` with the frozen classes. Rain match check (`rain-match.mjs`)
against the S4 run before scoring. Order S6 then S7, one at a time, through wait_for_gpu.

## 9. Compute Requirements
About 40 min GPU per run, 2 runs, ~1.4 GPU h with slack. CPU minutes for scoring. Cheaper test done: CPU sandbox P6
and GPU parity EXP-2026-402.

## 10. Acceptance Criteria
- Mechanism PASS: S7 marks 5966/5968 within ±0.03 m of 0 error AND S6 moves them < 0.05 m (forecasts hold).
- stageHead is kept as a candidate switch (not a default) only on PASS, and needs the Keyport no-change check before
  any pin. A fail is reported as a finding; the switch stays off.

## 11. Results
## 12. Decision
## 13. Findings

### Amendment A1 (11 Dec 2026 ~22:25 UTC, after S6, before S7)
S6 ran 21:56-22:19 UTC (1414 s GPU) and tripped the launcher's stop rule: `replayInflow: 'recorded'` ran with **no river
entry at all** (summary.json `inflow: []`, books.inflow 0). The 15-minute USGS service (waterservices.usgs.gov/nwis/iv)
timed out from THE-COW and the app drops an entry with no 15-minute flows (warning not printed headless). USGS daily
values for the Saugatuck (01209500), 28-31 Oct 2012: 1.5-1.9 m3/s. So S6 is "river off", not "recorded flows".
S6 scores: 5966 +0.161, 5968 +0.163 (wet), 5967 dry +0.131 at ground; edge peak 3.118 m on 119 held cells (S4: 95).
- H2b as posed (does the 141 m3/s design inflow cause the rise?) is answered by S6 as it is: removing it moved the wet
  marks by +0.01 m (forecast: < 0.05 m). HELD. A real 1.7 m3/s would not change that.
- Decision before S7, within the same approval: run S7 on the same no-inflow basis (its project also has
  `replayInflow: 'recorded'` and meets the same empty fetch), so S6 vs S7 differs only by `stageHead`. The S7 forecast
  stands as written (5966/5968 within ±0.03 m of zero error, from +0.16). Stop S7 if its summary shows any inflow entry
  (then the two runs are not like-for-like).
- Finding for the replay code: `replayInflow: 'recorded'` silently becomes "none" when the 15-minute service fails.
  It should fall back to daily values or stop the run; fix proposed separately, not in this experiment.
