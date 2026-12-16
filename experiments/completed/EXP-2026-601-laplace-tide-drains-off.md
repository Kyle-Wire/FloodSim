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

Approved by the coordinator 12 Dec 13:55Z (`exp.py approve --by coordinator --verifier "independent subagent (SLR thread)"`).
Run 12 Dec 9:10-10:20 AM ET on THE-COW, FloodSim bd3ef87, twin `POC-Tract-LA-0703-box-drainsoff` (original unchanged),
0.83 GPU h of 1.5. Drains off was confirmed: source none, no coupling block, 0 m³ exchanged. Raw files are in
`C:\Users\kylew\sparc-scratch\slr-la\drainsoff\`.

| | L1, 1.91 m | L2, 2.688 m |
|---|---|---|
| (a) edge peak | 1.910 m on 3,101 cells: PASS | 2.688 m on 3,180 cells: PASS |
| (b) settled site depth (mean of last 2 h) | 0.000 m vs 0.31: **FAIL** | 1.087 m vs 1.09: PASS |
| (c) wet at end vs still water | 62.7 % vs 69.0 % (-6.3 pp): **FAIL** | 99.7 vs 99.7 %: PASS |
| wet at peak | 67.8 % | 99.8 % |
| site peak / first water | never wet | 2.744 m at ~543 s / ~238 s |
| surface books | -7.1e-4 | -7.3e-4 |
| run time | 1,273 s | 1,673 s |

Independent verifier (subagent spawned by this thread after the runs, given the pass line, the raw outputs and the code,
not the owner's prediction or reading): **overall FAIL**. L2 passes all three; L1 fails (b) and (c).
- Code at bd3ef87: `overlandSeeds` seeds the whole edge once the level is at or above the spill, and `tidalEdgeCells`
  keeps cells at or below level + 0.3 m. The ghost cells hold the stage every step with no ramp, which fits L2's 5.6 cm
  start-up overshoot. No seed or spill fault found at these levels.
- Slow fill over a shallow lip is plausible for L1. A 5 cm head over a lip at about 1.86 m passes ~68 m³/h per metre of
  crest (q ≈ 1.7·h^1.5), roughly 820 m³ in 12 h, against ≥ 9,150 m³ needed (more, since the nearby pool stands at
  0.567 m). This contradicts the reading written beforehand (a (c) fail = spill or seed problem).
- Concerns: the wet share falls from 67.8 % to 62.7 % while the lake is held (infiltration? thin-film threshold?);
  check the pool's level over time, compare cell by cell against still water, and report books in m³ (-7e-4 is small,
  and it does not compare with drains-on runs whose relative miss was diluted by ~1 million m³ of drained flow).

## 12. Decision

Rejected as a known-answer pass. The tide edge on land reproduces still water when the head over the lowest lip is large
(L2, 0.8 m above the 1.86 m lip), but not when it is a few centimetres (L1, 5 cm), within 12 h. Nothing is kept or pinned.
No change to the engine or the report: sea-level report records are gauge-based (F8) and Philadelphia is not reached.

## 13. Findings

- With drains off, A7's L1 dry site does not come from the outlet sink alone: the site stays dry. So FLD-E1 was real (L2's
  settled depth is unchanged) but was not why L1 stayed dry.
- A dynamic run and a bathtub fill disagree near the spill level. That is expected physics (the fill time over a shallow
  lip), not necessarily a fault, but this run cannot tell slow fill from loss (infiltration, a receding wet share).
  Sea-level levels near a box's spill level need either a much longer hold or a statement that bathtub is an upper
  bound there.
- Open: the receding wet share in L1; GPU books on tide edges (FLD-E2).
- Next most informative step (cheap, no new run): from L1's saved outputs, the pool level over time (rising = slow fill,
  flat = cut off), whether infiltration was on, the volume in m³, and a cell-by-cell compare with still water. Asked of
  the device session 12 Dec.

### Follow-up readout (12 Dec, saved L1/L2 outputs only, no new runs; files `L1-L2-followup.json`, `L1-end-vs-still-water.png`)
- **Pool nearest the site was still rising at the end of L1.** Level rebuilt from first-wet times, so it's an estimate: about 0.523 m at 8 h, then 0.535, 0.546, 0.558 and 0.564 m at 12 h, about 1.2 cm/h. The hollow held about 1,110 m³ against 19,750 m³ at still water. At the late rate (about 110 m³/h) it would need roughly a week to fill. This supports slow fill over the shallow lip (H2), not a cut-off.
- **Cell compare, L1 end vs still water at 1.91 m (1 m² cells):** 369,014 wet in both, 37,592 still-water only, 335 model only. 81 % of the still-water-only cells (30,578) are one patch around the site; the next largest patch is 115. So outside the site's hollow the run matches the fill.
- **Infiltration was on** (Green-Ampt, normal wetness), taking 8,689 m³ in L1 and 13,816 m³ in L2. That explains the wet share receding while the lake was held. Both runs started dry (0 m³; the "gauge" start applied nothing).
- **Books in m³:** -131 (L1) and -467 (L2) against 176,159 and 627,627 m³ on the surface. Small.
- **Reading:** the tide edge reproduces still water wherever the head over the way in is large. Near a spill level it fills on the order of days, not hours. For still-water sea-level levels this is a known limit of a dynamic run with a finite hold, not a fault. A bathtub fill is the upper bound there.
