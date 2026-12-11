# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-601
Model: FloodSim
Feature: tide edge on land (coastSpill + slrMeasured + coastFallback), known-answer rerun of A7 with drains off
Owner: thread "Improve sea-level rise flooding under the new standard"
Date: 11 Dec 2026
Status: Proposed. HELD by the coordinator (11 Dec 21:40Z): street ponding and river have the GPU first.

Flood type (FloodSim only): sea-level rise
Champion commit: `main` at launch time, every switch default except those named below (record the hash in the Live log)
Candidate branch/commit: none (no engine change). Run settings: `coastFallback` on, `slrMeasured` on, `coastSpill` 1.76 m, drain source `none`, Buildings scenario
Data buckets used: SANDBOX / known answer only (still water from the terrain). No observations are read. The tide-gauge TEST set (slr-test1) is spent and not touched.
Approval: pending; coordinator (≤ 2 GPU h)
Independent verifier (required for T4+): to be named by the coordinator before launch. They read `app/map.js` stageEdgeCells / `src/waterlevels.js` overlandSeeds, the run summaries and the still-water reference, not this thread's summary.
SPARC Live log or card: `~/sparc-live/logs/Flood--slr-la-drainsoff.log` ("job 1 of 2", "job 1 done in N s", closing `<UTC>  ALL_DONE`), via `tools/gate2/wait_for_gpu.sh` with `SPARC_EXP=FloodSim/EXP-2026-601`

## 1. Problem

Does FloodSim's tide edge, carried overland by `coastSpill`, fill low land to the still-water level the terrain predicts? A7 could not answer this. Its free off-site outlets drained the box (FLD-E1), so the L1 site stayed dry where still water stands 0.31 m deep.

## 2. Baseline

A7 (FASTLOOP, 10-11 Dec, FloodSim 5a8a0d6, project `POC-Tract-LA-0703-box` on THE-COW, drains on, 16 free off-site outlets):
- L1, 1.91 m: site dry, water near the site at 0.56 m, 842,000 m³ out through the outlets, books 1.3e-4
- L2, 2.69 m: site peak 2.744 m against a limit of 2.738, settled 1.09 m deep and level with the lake, 1,122,000 m³ out, books 2.0e-4

Each run had the smallest batch storm (5 mm/h for 5 min) and then 12 h. Edge cells: 3,101 at 1.91 m and 3,180 at 2.69 m.

## 3. Diagnosis

- Confirmed: free off-site outlets below the tide are a sink. A7's volumes show it, and so does EXP-2026-600: in the sandbox a free outlet leaves the site 0.114 m low, while drains off gives exactly the tide.
- Confirmed: the `shoreOutfalls` gate is not yet usable here. It holds the level but leaks 3.4 % at start-up, and SWMM books are off by -15.8 % (FLD-E5).
- Suspected: books on the GPU tide edge (FLD-E2; the CPU closes). The start-up wave caused L2's 6 mm overshoot.
- Unknown: whether culverts or pumps connect the inner ring's canals (standing at 0.43 m) to the lake (H3). Drains off cannot test this.

## 4. Scientific Research

Still-water ("bathtub") fill is the accepted first-order reference for sea-level inundation mapping: NOAA's Sea Level Rise Viewer uses hydrologically connected fill on lidar. The regional check (10 Dec) already put this site in line with it, within about 0.2 m. A dynamic 2D run should settle to the connected fill when the forcing is held long enough. Where it doesn't, that's down to friction or duration (H2), a missing sink or source, or the edge seeds. The shallow-water solver's lake-at-rest and stage-edge behaviour pass the CPU core suite.

## 5. Competing Hypotheses

- H1 outlets were the only reason A7 missed still water. If true, drains off settles at still water at the site in both runs.
- H2 overland advance over flat ground is too slow in 12 h. If true, L1 stays below still water even with drains off. L2's 4-minute arrival argues against it.
- H3 the spill level or seeds are wrong. If true, L1 floods where the 1 m fill says dry, or the reverse. This is checked against the A7 still-water map.
- H4 the start-up wave overshoots. If true, the peak exceeds still water by a few mm while the settled level does not. This is reported, not judged.

## 6. Predicted Outcomes

- L1 (1.91 m): the site floods to still water, settled depth 0.31 m ± 0.05 m (the 1 m fill gives the 0.31 m).
- L2 (2.69 m): settled depth 1.09 m ± 0.05 m, unchanged from A7, because the site was already level with the lake.
- Unchanged: edge level within 0.02 m of the level asked; edge cell counts 3,101 and 3,180.
- Possible side effects: the GPU books still miss (FLD-E2, reported); a peak overshoot of a few mm (H4); slow fill in L1's far corners.

## 7. Historical Residual Screening

No observation table exists for this place. The comparison is against A7's own runs and the terrain fill, so neither Grid-Zip nor a residual gate applies. If the wet share at peak goes past still water + 5 points, the map tiles are shown.

## 8. Test Plan

- T0: drain source `none` confirmed in the run's `summary.json` (no coupling block), `tide.edgeCells` as above.
- T1: CPU core suite unchanged (no code change).
- T2: EXP-2026-600 already done (drains off settles at the tide in the sandbox).
- T3: none extra.
- T4: two GPU runs, L1 then L2, one build, 12 h each, smallest batch storm as in A7.
- T5: none (no observations).

## 9. Compute Requirements

- Expected runtime: about 1.5 GPU h. A7 took 32 + 50 min with drains on; with drains off it should be the same or less.
- GPU requirement: THE-COW, back of the flood queue via `wait_for_gpu.sh`.
- CPU / memory: as A7.
- Dependencies: THE-COW reachable; the box project and its `project.json.before-tide` backup in `sparc-scratch\slr-la\box\`.
- Cheaper alternatives considered: (1) a CPU run of the real box. At 589,438 cells for 12 h it would take many hours on CPU, so GPU is cheaper. (2) Only L1. L2 is the check that the outlets weren't hiding a second fault at high water, and A7 already had it, so it costs the second half-hour.

## 10. Acceptance Criteria

Fixed before launch. Pass = both runs meet all of:
- (a) edge peak within 0.02 m of the level asked
- (b) settled site depth (mean of the last 2 h) within 0.05 m of still water: 0.31 m for L1, 1.09 m for L2
- (c) share of open cells wet at the end within ±5 points of the 1 m still-water share for that level
Reported, not judged: books (FLD-E2), peak overshoot, time to reach the site.

A fail on (b) in L1 with (c) passing points at H2 (slow fill). A fail on (c) points at H3 (seeds or spill).

## 11. Results

## 12. Decision

## 13. Findings
