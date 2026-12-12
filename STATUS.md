# FloodSim — Model Development Status

Last Updated: 11 Dec 2026 (standard put in place; every flood thread paused by Kyle at 3:44 PM ET to restart under the new rules)
Current Champion Commit: `main` c605000 with every switch at its default (PR 63 merge, 11 Dec 2026)
Product pin (reports): 72bc76b (climate-home-inspection `docs/product/DEPENDENCIES.md`, D80)
Current Model Version: unversioned (commit-pinned)
Active Experiment: none (all paused 11 Dec)
Current Development Priority (Kyle, 10 Dec): street ponding and river first, then the other types

Rules: `MODEL_SPECIFIC_RULES.md` here and `docs/standards/MODEL-DEV-STANDARD.md` in climate-home-inspection.
Each flood type below has one owning thread; only it edits its section. Others add a dated line under
"Notes from other threads" at the bottom. Detailed evidence stays in each type's FASTLOOP and results files.

## 1. Model Overview

Browser-native 2D shallow-water solver (CPU fp64 reference, WebGPU production) on a 1 m grid built from open data,
coupled to EPA SWMM 5.2.4 (WebAssembly) for pipes, rivers and storage. Forcing: Atlas 14 design storms, MRMS/radar
replays, tide and surge edges, river inflows. Six flood types share one solver and one run interface
(`benchmarks/compound/INTERFACE.md`).

## 2. Component Status

Classifications follow Section 14 of the standard; evidence is the climate-home-inspection test ledger
(`docs/methods/status.json`, ids `flood/...`) unless named. Full table: `docs/standards/CAPABILITY-REGISTER.md` there.

| Component | Status | Confidence | Known Limitations |
|---|---|---|---|
| 2D surface solver (dam-break, flood plains) | Physically Benchmarked | High for the benchmark cases | EA 2D 88 of 94 measures inside the published spread; HEC-RAS 2D within 0.1-0.8 cm. EA test 8a/8b not run (inputs unreleased) |
| Mass conservation, surface | Numerically Verified | High (rain), medium (tide edge) | water books 0.26 %; tide-edge runs miss 2e-6 to 2e-4 of moved volume (cause unknown) |
| GPU vs CPU parity | Numerically Verified | High | `test:gpu` only on THE-COW; new switches need their own parity line |
| Pipes and drains (SWMM coupling) | Limited | Low | Gate C pumped volume 16 % low; one-system sandbox 3 of 11 on main; drain network is synthetic except NYC basins (PR 67) |
| Real rain floods at houses (marks, walls) | Limited | Low | high-water marks RMSE 0.61-0.85 m; wall check r2/r3 fail; Ida Forest Hills 0.2 m low |
| River stage at gauges | Experimental | Low | RT-3 intermediate look median miss 0.54 m (model high); bed depth unknown where unsurveyed |
| Street ponding at sensors | Experimental | Low | 10 FloodNet sensors: typical miss 3.5-4.8 in, wet/dry 3-4 of 10; model hardly changes between storms |
| Tidal (sunny-day) | Experimental | Low | wet median miss ~5.9 in; lidar bathtub still beats the model (2.4 in) |
| Storm surge | Experimental | Low-medium | gauge level on the edge: 0.34 to 0.15 m median miss on 3 practice sites (11 marks); Keyport rerun failed its rule |
| Compound (rain + tide) | Experimental | Low | one box (Hamilton Beach), one storm: bay-gauge edge 4.33 to 1.89 in, 5 sensors, DEV |
| Sea-level rise, still water at tide gauges | Independently Validated (narrow) | Medium | held-out 12 gauges pass (today's level 0.022 m high); overland tide on land (LaPlace) failed its rule |
| What-if emulator | Numerically Verified | Medium | both fixed rules pass against its own FloodSim runs; not against observations |

## 3. Known Errors (cross-type)

- **FLD-E1 Free off-site outlets drain tide boxes.** LaPlace runs lost 0.84-1.12 million m3 in 12 h through 16 outlets
  below the tide; Hamilton tide-only lost 0.30 million m3. Fix exists behind `shoreOutfalls` (tidal); not default. It holds an overland tide at still water but leaks at
  start-up (FLD-E5; EXP-2026-600).
  Owner: Compound (interface), with Tidal and Sea-level rise.
- **FLD-E2 Tide-edge surface books** 2e-6 to 2e-4 on GPU. Cause unknown; the CPU reference closes to ≤ 3e-12 on 40 tide-edge
  sandbox runs, so suspect the GPU path. Owner: Core.
- **FLD-E5 Gated outfall leaks and SWMM books miss.** A tide-gated off-site outlet shut from t=0 passed 77 m³ (3.4 % of inflow)
  in the first 30 min of an overland-tide sandbox, SWMM continuity -15.8 % (83 in, 19 stored, 77 out; EXP-2026-600,
  `node benchmarks/slr/sandbox/run.mjs --cases gated`). Likely the same family as TSH3 (-4 to -13 %) and K7/K14 (-1.2 %).
  Owner: Core (coupler / SWMM gated outfalls), with Tidal and Compound.
- **FLD-E3 Synthetic drains.** Assumed grate positions recall 0.31 of real NYC basins (corner rule 0.63). Owner: Street ponding.
- **FLD-E4 Unsurveyed river beds.** No gauge-free predictor of bed depth found (P10). Product fallback: a stated ± range. Owner: River.

## 4. Active Research

See each type's section. Cross-type: how a replay initialises water when the start tide is already high (tidal note);
whether thin-sheet advance over flat streets is too slow (compound path check, sandbox case owed).

## 5. Active Experiments

| ID | Hypothesis | Stage | Owner | Status |
|---|---|---|---|---|
| (none) | All flood work paused 11 Dec 3:44 PM ET. New work starts with an EXP id from this repo's block (rules §1). | | | |

## 6. Approved Experiment Queue

Empty. Approvals are recorded on THE-COW with climate-home-inspection `tools/exp/exp.py` and listed here.

## 7. Recent Decisions

- 11 Dec, Kyle: model work restarts under the Model Development Standard v1.0 (rule 8); one new agent per flood type.
- 11 Dec, Kyle: use NYC DEP real catch basins in buyer reports (PR 67, `?utilities=none` for A/B baselines).
- 11 Dec, Kyle (semi-restart): lightweight CPU tests first; GPU only after a CPU check names a fix, then 2-3 picked sites.
- 10 Dec, Kyle: street ponding and river first, then wind and fire.

## 8. Accepted Improvements

Accepted into the champion's defaults since the cycles began: none of the physics switches (all off by default).
On main and used: residual tables (`src/residuals.js`, PR 58), mapped outfalls on water under `shoreOutfalls` and IEM
pacing / `FLOODSIM_OFFLINE` (PR 63), buried-outfall fix F34 (PR 61), `coastSpill`, `slrMeasured`, `coastFallback` (PR 54).

## 9. Known Regressions

None recorded against the champion. Unmerged branches hold work that is NOT on main (read before building):
`claude/project-thread-7aa8x5` (+23, river scoreread), `claude/ponding-stiffness-179700082431200` (+17, ponding A7-A11
and inlet tiers, no PR), `claude/project-thread-qi310y` (+13, surge probe 5b), plus open PRs 53 (tidal), 64 (compound),
65 (surge), 66 (river), 67 (NYC basins).

## 10. Next Priorities (ranked by information per GPU hour)

1. Street ponding: inlet positions (corner rule passed on 30 boxes) tested on CPU before any GPU set.
2. River: no-survey bed range as product fallback; BO on channel and floodplain n on CPU strips; weir controls at CO/SD/CA.
3. Tidal: one probe (TD) with drains to shore outfalls, already specified with a forecast.
4. Compound: components first (tide-only passes dry tides, rain-only inland) before any coupled verdict.
5. Surge: GPU test suite for `stageHead`, then Westport S7, then Michael marks split.
6. Sea-level rise: rerun L1/L2 only after off-site outlets can hold the edge level (FLD-E1).

## 11. Agent Instructions

Read this file, `MODEL_SPECIFIC_RULES.md` and the shared standard before modifying the model. Update your own type's
section after meaningful findings. Do not overwrite another thread's findings. Do not claim validation without
evidence. Every THE-COW job shows on SPARC Live.

---

## River (riverine flooding at gauges)
Owner: the river thread (last: "Run flood cycle 2"). Record: `benchmarks/cycles/c2/FASTLOOP.md` (P1-P10), `benchmarks/rating/`.

- Candidate: champion + G3 (`steadyTest.channelN 'bankfull'`, n 0.035 on the bankfull footprint). 10 DEV sites:
  median |error| 0.576 to 0.471 m (marginal keep, ledger `flood/c2-g3-probe`). Bridge sites and NY still 0.5-1.1 m high.
- Dropped: G1 bed carve by flight-day flow, G2/G32 bridge scour, G34 open decks, G13, G5, G13F, constant carve.
- Diagnosis: error tracks surveyed bed deficit at the gauge (rho 0.84 with G3 error). Surveyed bed (G36S, 600 m, lidar-snapped
  stem) cut 3-site median 0.32 to 0.20 m, diagnosis only (needs a survey). No gauge-free proxy (P10). Datum right at all 10;
  rating slope too steep at CO/MN, too flat at AL/TN/CA; CA and AL lows mostly scorer/input.
- Paused mid-step: P10 step 5 rating-slope CPU sandbox (4 points, model = 2D strip within 0.02 m). Station scorer
  `SCORE_READ=station` built on branch 7aa8x5 (not on main).
- Open leads: BO on channel + floodplain n; weir/flume controls at CO, SD, CA; WV downstream hold-up; SD inlet on rebuild.
- Held-out: unscored RT-2/RT-3 gauges are TEST; RT-1, walls, E4-E9, the 10 c2 sites are DEV.

## Street ponding and drains (pluvial)
Owner: the ponding thread (last: "Close near-house flood gaps"; also owns shared drain settings). Record: `benchmarks/pluvial/FASTLOOP.md` (through A11).

- Baseline (10 NYC FloodNet sensors, two storms): typical miss 3.5-4.8 in, wet/dry 3-4 of 10. The model barely changes between
  storms while sensors swing (model too stiff: 0.05 vs 0.19 in per mm/h of 5-min rain, post hoc).
- Real city basins at Linden: false 11.5 in flood to 5.0-5.2 in; basin positions, not outfalls, carry it (one sensor).
- Inlet sources (A10/A10.1, 30 boxes): assumed grates recall 0.31, corner rule 0.63 / precision 0.42 (passes), kerb-line
  fails, Mapillary coverage 38 % (tier 3 detector step 0 fails citywide).
- Drains off at Linden (A9 job 1): 22.5 in vs 12.2 with drains (forecast 13.5 missed by 9 in).
- Scoring: low-point score (publisher's datum) reported second, not official (6 of 10 wet/dry in August).
- Paused: A11 CPU sandbox (assumed vs corner vs real inlets at Linden/Wallabout/Bell) not run; A9 held after job 1.
- Open: PR 67 (NYC basins default on, Kyle approved); branch ponding-stiffness has no PR; CHI decision line + pin move owed.

## Tidal (sunny-day flooding)
Owner: the tidal thread (last: "Build and test tidal flooding"). Record: `benchmarks/tidal/FASTLOOP.md` (through A6.1), open PR 53.

- 14 tide-driven NYC sensors. Model wet median miss ~5.9 in (5 m read); lidar bathtub 2.4 in. TSH3, TI not kept.
- Read rule fixed (A5): median water surface on open wet cells within 5 m minus lidar ground at the point.
- Inputs check: no per-gauge datum offset; 3DEP vs NYC 2017 lidar differ 0.6-3.4 in (split-half test fails, ground stays 3DEP);
  6 of 13 sensors flood through drains before any land path opens.
- Specified, not run: probe TD (5 runs, 19 Apr 2026 tide; TI + `shoreOutfalls` at beach84/edgemere, Hamilton control) with forecast.
- Marsh streets (Snake Rd, Church Rd) lose height across marsh: keep out of drain verdicts.

## Storm surge
Owner: the surge thread (last: "Build and test storm surge flooding"). Record: `benchmarks/surge/FASTLOOP.md`, `STORM2-PLAN.md`, open PR 65.

- Sandy marks: gauge level on the model edge 0.34 to 0.15 m median miss on 3 practice sites (partial). Keyport rerun failed
  its rule (bay marks 1.7 m low behind a wall, waves untested).
- Built behind switches: `replayInflow`, `stageHead`, `edgeGaps` report, frozen scorer classes; wlGuard/wlBlend/wlLiftM test-only.
- Owed: `npm run test:gpu` for stageHead on THE-COW (probe 5 failed rc=1 in GPU tests), one Westport S7 run, then pin, split Michael
  2018 marks TEST/SEALED by location, CPU data check.

## Compound (rain + tide + river) and the one-run interface
Owner: the compound thread (last: "Build and test compound flooding"). Record: `benchmarks/compound/FASTLOOP.md` (A1-A10), `INTERFACE.md`, open PR 64.

- One-system sandbox: main 3 of 11 (stage 4/14, local 11/14 after F34); K7/K8/K14 unexplained.
- Hamilton Beach 29 Sep 2023: C = max(R, T) (no addition); bay-gauge edge (Rockaway Inlet) passes A9, 4.33 to 1.89 in on 5
  sensors (DEV, one box). Rain used 157 mm vs gauge-corrected MRMS 165 mm.
- A10 order: inputs, then components (tide-only on dry tides, rain-only inland), then coupled, then held-out (3+ boxes).
- Owed: sandbox case for thin-sheet tide advance over a flat street (102nd St).

## Sea-level rise
Owner: thread "Improve sea-level rise flooding under the new standard". **Cycle CLOSED 12 Dec 2026 (Kyle).** Record: `benchmarks/slr/FASTLOOP.md` (A1-A7), experiments 600-601.

Final state
- Tide-gauge still water: passes held-out (slr-test1, 12 gauges; TEST spent, no SEALED set drawn). Report record F8 is gauge-based; the Philadelphia samples are not reached by the tide.
- Tide on land (LaPlace box, `coastSpill` 1.76): EXP-2026-601 (drains off, verified) passes at a lake 0.8 m above the lowest way in (L2: site 1.087 vs 1.09 m still water) and fails within 12 h at 5 cm above it (L1). The site hollow was still filling at ~1.2 cm/h, so roughly a week to still water. Elsewhere the run matches the fill (81 % of the mismatch is one patch at the site). Near a spill level, bathtub is the upper bound for a finite hold.
- Free off-site outlets below the tide are a sink (FLD-E1): the `shoreOutfalls` gate holds level but leaks at start-up (FLD-E5, EXP-2026-600). Tide-on-land runs use drains off until FLD-E5 is fixed.
- Nothing kept or pinned from this cycle. No engine code changed (sandbox `benchmarks/slr/sandbox/run.mjs` added).

Open leads (owner if not this type)
- FLD-E5 gated outfall: start-up forward leak (Core) and SWMM books on tide outfalls (Core EXP-70x; no stub variant fit for runs).
- FLD-E2 tide-edge surface books, GPU only so far (Core).
- Infiltration under a held tide (8.7k m³ in L1) and the start-up wave (5.6 cm overshoot, no surface `stageRamp`).
- `exp.py finish` for EXP-2026-601 not recorded on THE-COW (the device's permission check refused it). Fold it into the next approved run. Result line in REGISTRY.csv.

What would reopen it
- A place with tide edge cells (edgeCells > 0) entering a report (Louisiana tract, any coastal order), or a buyer-facing sea-level claim needing a SEALED gauge read.
- A fix to FLD-E5, so drains can stay on in tide-on-land runs, or storm surge / compound needing long holds near a spill level.
- A new NOAA sea-level scenario release or a tide-gauge datum change.
## Core (shared solver, ingest, GPU)
Owner: none standing; the coordinator assigns. Record: `benchmarks/FINDINGS.md` (F1-F34), `benchmarks/physics/`.

- Open: FLD-E2 tide-edge books (GPU only?); FLD-E5 gated-outfall leak and SWMM books (EXP-2026-600); coarse 2 m runs lose gutters and kerbs (F22); stage-ghost "stale water" claim checked and not real.
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
- 11 Dec 2026 (sea-level rise thread, for Core): surface books with a tide edge close on the CPU reference (compound sandbox, 40 runs, 8e-16 to 3e-12) but miss on every GPU tide-edge run (35 runs, 2e-6 to 2e-4). Suggests the GPU path (fp32 sums or edge accounting there), not the stage-edge method. A small GPU-vs-CPU tide box in `test:gpu` would separate the two. Chart: project files flood-sea-level/stage2-diagnosis.png.
- 11 Dec 2026 (sea-level rise thread, for tidal + compound): EXP-2026-600: a tide-gated off-site outlet (`shoreOutfalls` form) whose gate is shut from t=0 still passes 77 m³ in the first 30 min of an overland-tide sandbox, with SWMM continuity -15.8 % (83 in, 19 stored, 77 out). Same family as the TSH3 / K7 / K14 pipe books? Case: `node benchmarks/slr/sandbox/run.mjs --cases gated` (~2 min).
- 11 Dec 2026 (sea-level rise thread, FLD-E5 follow-up with compound's stub lead, PR 73): on the gated repro a 1-2 m outfall stub takes SWMM books from -15.8 % to +1.4/+1.7 %, but the start-up leak through the shut gate stays (77 to 93 m³). Neither outfall depth nor a FIXED stage in the .inp changes it. So FLD-E5 is two items: (i) books from the last pipe's half-volume (compound fix), (ii) forward flow through a shut gate while the sag fills (open). Switches SLR_STUB / SLR_FIXED / SLR_OUTDEPTH in `benchmarks/slr/sandbox/run.mjs`.
