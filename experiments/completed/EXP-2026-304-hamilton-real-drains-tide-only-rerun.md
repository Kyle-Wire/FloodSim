# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-304 (rerun of EXP-2026-302 as amended; exp.py cannot reopen the stopped 302 record)
Model: FloodSim
Feature: tide-only twin (TR) of compound's EXP-2026-506 (CR): Hamilton Beach with real NYC basins and outfalls
Owner: tidal thread ("Improve tidal flooding under the new standard")
Date: 12 Dec 2026
Status: DONE 12 Dec 2026 ~18:05Z, NOT KEPT (not a clean base). Approved by the coordinator 12 Dec 2026 17:08Z (T4, about 45 min GPU, cap 1 GPU h, stageNet=true). Text below is EXP-302 with its amendments, unchanged; amendment 2 and the re-approval apply.

Flood type (FloodSim only): Tidal (the A10 tide-only component of Compound)
Champion commit: main bd3ef87, every switch default
Candidate branch/commit: compound eyuo30 fd37951 (main with PR 78 stageNet + shoreLow + grate guard) + PR 67, SET stageNet=true. Originally: compound's build for EXP-2026-506 (branch eyuo30 3c816ea or later): real basins, real outfalls
(JAM-656/635/636 as shore outfalls with stage tailwater), shoreOutfalls, no grate on water; edge gauge = the EXP-2026-301 pick
Data buckets used: DEV. The 15 Nov 2024 tide (replay date 2024-11-15) is SPENT DEV: it shaped the A5 read and has
TO, TO-S, TI and TSH3 runs. It is chosen on purpose so TR can be set beside those runs. No TEST or SEALED value read.
Approval: APPROVED by the coordinator 12 Dec 2026 14:07Z (paired with CR, about 1.5 GPU h for both, cap 2 GPU h; queue behind ponding and river). exp.py record: --by coordinator once exp.py is on THE-COW.
Independent verifier: fresh independent subagent spawned by the tidal thread; a reviewer who reads the run's summary.json, the build check and score.py output (not this
thread's summary), named before the result is recorded.
SPARC Live log or card: Flood--tidal-tr.log

## 1. Problem
The 2D model has never run a Jamaica Bay tide with the real drain network. The synthetic network sends every Hamilton
inlet to a free off-site outlet and puts two inlets on the canal bed (compound EXP-2026-505), so it drains the canal
and the streets. Before real drains can be trusted for rain-plus-tide (CR), they must do no harm on a dry tide.

## 2. Baseline
15 Nov 2024 at Hamilton, A5 point read, observed / TO (Battery, synthetic drains) / TI (Inwood, synthetic drains) /
bathtub at Inwood, inches: 102nd St 9.21 / 0 / 9.72 / 11.99; 161st Ave 7.60 / 5.20 / 9.06 / 9.12; Russell St 1
12.83 / 9.84 / 13.66 / 13.64; 1st St/104th (flagged) 12.87 / 0 / 6.38 / 6.44; Davenport Ct 1 19.02 / 10.47 / 22.76 /
22.78 (`pathcheck/ticompare.json`, FloodSim fu9288 d872cf3). TI wet median |miss| on these five 1.46 in.

## 3. Diagnosis
Confirmed: synthetic outlets are off-site and free; two inlets drain the canal (EXP-505). Suspected: with the bay
gauge on the edge the open streets are set by the edge level (TI = bathtub within 0.1 in at four sensors), so real
drains should change little on a dry tide. Unknown: whether real outfalls with stage tailwater push tide up through
grates earlier (the drain path seen at Rockaway), and whether SWMM books close (FLD-E5b open, bounded ~100 m3).

## 4. Scientific Research
As STAGES-1-4.md: Gold et al. 2022 (networks flood within the mean tidal range), Thelen et al. 2024 (check valves
leak; 3Di weir model). No flap gates are assumed on JAM outfalls unless the city layer says so.

## 5. Competing Hypotheses
- R1 Real drains are neutral on open streets on a dry tide (edge level rules). Falsified if any Hamilton sensor moves
  more than 1.5 in against TI-at-the-same-gauge.
- R2 Real outfalls bring tide up through grates and raise street water. Supported if 3 or more sensors rise 1.5 in or
  more, or water appears at grates before the land path opens.
- R3 Books or start-up fault: SWMM continuity beyond 1 % (shaft-corrected) or a node over its rim in the first 15 min.

## 6. Predicted Outcomes (written now)
R1: every sensor within 1.5 in of the connected bathtub at the chosen gauge; wet median |miss| on the five readings
<= 2.0 in (1st St/104th shown with and without); 102nd St within 2 in of 9.21 in. Books: raw within 1 %, corrected
within 0.3 %. Unchanged: no grate on water; nothing over a rim in the first 15 min.

## 7. Historical Residual Screening
Residual table (sensor, residual inches, edge level, drain inflow at the nearest grate) written beside the result.
Grid-Zip not applied (5 readings).

## 8. Test Plan
T0: compound's build-only check (no grate on water, outfalls as stated). T2: tidal sandbox `--check` passes on the
build's commit. T4: one GPU run, TR, 15 Nov 2024. No T5.

## 9. Compute Requirements
One run, about 45 min GPU on THE-COW, queued with CR via wait_for_gpu.sh (SPARC_EXP=FloodSim/EXP-2026-302). Cheaper
alternatives: the connected bathtub (EXP-301) answers the edge question; only a run can show what real pipes do.

## 10. Acceptance Criteria
TR is a CLEAN BASE for CR if R1 holds (every sensor within 1.5 in of TI at the same gauge or of the bathtub), wet
median |miss| <= 2.0 in, and R3 is clear. If R2 shows instead, CR's verdict is read against TR, not against the
synthetic-drain runs. Nothing becomes a default from this run.

**Amendment before TR runs (12 Dec 2026, 16:25Z).** From CR on the same build (compound EXP-2026-506, independent check):
the combined surface + pipe water balance was -0.42 % (about 1-2e4 m3 created), likely tide backflow from shore outfalls
not drawn from the canal and put back on it (outfall inflow read unsigned; sent to Core). Added to R3: the combined
balance must be within 0.1 % (CI managed 0.0003 %), else TR's drain-path levels are not trusted and TR is read for its
surface levels only (edge-held). Also printed beside the verdict, never used for it: each sensor's miss with NYC 2017
ground instead of 3DEP (A6.1 split-half test failed, ground stays 3DEP).

**Hold (12 Dec 2026, 16:25Z, before TR ran).** Under Kyle's reminder (cheap tests before GPU), TR waits for Core's CPU
fix of the shore-outfall backflow balance; it is re-proposed with the fixed commit. No GPU time used.

**Correction (12 Dec 2026, 16:55Z).** "No GPU time used" above is not confirmed: TR had started on THE-COW at about
16:17Z, and compound asked the device session to stop it. GPU used: 343 s (5.7 min), 16:17Z to 16:23Z (compound, from exp.py "stopped" record).
No TR output is read or scored.

**Amendment 2, before any rerun (12 Dec 2026, 16:55Z).** Core's fix is FloodSim PR 78 (EXP-2026-704, switch stageNet =
Coupler stageReturns 'net', off by default). TR reruns only after Kyle merges PR 78 and THE-COW's worktree has it, with
SET stageNet=true added to the variant. Everything else stays as written above (build, tide, edge gauge, predictions R1-R3).
Added written checks: (i) combined balance within +/-0.05 % (Core's prediction; tidal's own line stays 0.1 %); (ii) printed
beside it, totals.stageBackflow against SWMM's external inflow less the coupler's own inflows, so the verifier can tell
per-cell netting of opposite outfall flows from a real leak. Re-approval by the coordinator is needed before the rerun.

Check (ii) uses PR 78 b34bbc6 fields in summary.json coupling: stageBackflowGrossM3, stageNettedM3, multiPipeReturns.
The verifier adds stageNettedM3 back before judging the +/-0.05 % line and reports both.

**Re-approval (12 Dec 2026, 17:08Z).** Coordinator re-approved TR with stageNet=true, about 45 min GPU, cap 1 h (gate check: cheaper tests done, not a final exam). PR 78 merged on main. exp.py: --by coordinator --ref "coordinator re-approval 12 Dec 17:08Z", via compound's THE-COW session.

## 11. Results
12 Dec 2026. Run 2026-12-12_125132 (THE-COW, build summary commit f0aa648, stageReturns net, 0 mm rain, edge USGS 01311875 peak
1.585 m 12:06Z), 1,480 s GPU (0.41 h of the 1 h cap). Files: benchmarks/tidal/results/20261212T-TR2*.{json,txt} (device commit
125560e, cherry-picked c1cce7b); chart project files flood-tidal/13-exp304-real-drains-hamilton.png. Scored by score.py e827420
(A5). Independent verifier: fresh subagent spawned by the tidal thread (read-only, given the files and this proposal only).
| Sensor | obs | TR2 | bathtub @01311875 | TI (Inwood) | TR2-obs |
|---|---|---|---|---|---|
| 102nd St | 9.21 | 13.10 | 12.93 | 9.72 | +3.89 |
| 161st Ave | 7.60 | 10.21 | 10.06 | 9.06 | +2.61 |
| Russell St 1 | 12.83 | 14.75 | 14.60 | 13.66 | +1.92 |
| Davenport Ct 1 | 19.02 | 23.79 | 23.72 | 22.76 | +4.77 |
| 1st St/104th (printed) | 12.87 | 7.53 | 7.40 | 6.38 | -5.34 |
- R1 bathtub leg PASS (max 0.17 in); TI leg FAIL at 102nd (+3.38, +2.44 after the 0.94 in gauge shift; no TI run at Rockaway Inlet).
- Wet median |miss| FAIL: 3.89 in (3.25 without 1st St) vs 2.0. 102nd within 2 in FAIL (+3.89). R2 not supported (1 sensor rises).
- R3: combined balance PASS (-0.021 %, both 0.1 % and +/-0.05 %; netted 4 m3, multiPipeReturns 2; SWMM external inflow minus
  coupler inflow = stageBackflow within 1 m3). SWMM's own continuity: -1.52 % raw (summary errorPct); corrected continuity NOT DETERMINED
  (about -0.9 to +0.3 %: compound 18:05Z, post-hoc fullyCorrectedPct redone with the tide-filled start; the earlier -0.53/-1.51 %
  set the starting shaft water to 0 and are withdrawn). SWMM's own book is not shown closed under tide; the R3 verdict rests on the combined books (-0.021 %), per Core 18:03Z.
  Pipe exchange: out of the pipes onto the ground 32,839 m3 (toSurface 12,091 + outfallReturned 20,748) vs into the pipes 32,005
  (stageBackflow 16,000 + toNetwork 16,005 = SWMM external inflow). SWMM out exceeds in by 834 m3 = network storage change +
  SWMM's own continuity miss (~-480 m3); the combined books carry it (-0.021 %). toNetwork ~= stageBackflow is the tide loop
  (up the shore pipes, out of grates and return outfalls, back down the inlets), not a shared counter (Core 18:04Z). Rim in first 15 min NOT MEASURED (no first checkpoint); SWMM flooding 0 over the run.
- Predictions: bathtub within 1.5 in right; median <= 2.0 wrong; 102nd wrong; SWMM raw within 1 % wrong (-1.52 %); corrected within 0.3 % not determined.
- Engine commit f0aa648 = local unpushed merge of fd37951 + 2d9390e (PR 67) in FloodSim-tr302; an independent redo gives the same tree c4299c7 (compound, 18:01Z). Resolved: the approved build.
## 12. Decision
NOT a clean base for CR. Real drains are now neutral (model = bathtub at the edge within 0.2 in at every sensor; the synthetic
outlet sink at 102nd is gone, and the backflow books close). Every miss comes from the edge level: on this one tide the streets
stood 1.9-4.8 in below the Rockaway Inlet peak. Real drains are not the lever for open Hamilton streets. No rerun.
## 13. Findings
1. With real drains and stageNet the coupled books close (-0.021 %); PR 78 works on a real network.
2. At open Hamilton streets the 2D model reduces to the edge-level bathtub, so tidal skill there is an edge-level question
   (EXP-301 territory, desk tests), not a GPU question.
3. 102nd St's earlier "right" answer under TI came from the synthetic off-site sink (compound EXP-500), not from physics.
4. Lesson: build every tidal run with watch_points.json and keep the first checkpoint, or the level-vs-time and rim checks are lost.
