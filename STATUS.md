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
  below the tide; Hamilton tide-only lost 0.30 million m3. Fix exists behind `shoreOutfalls` (tidal); not default.
  Owner: Compound (interface), with Tidal and Sea-level rise.
- **FLD-E2 Tide-edge surface books** 2e-6 to 2e-4. Cause unknown. Owner: Core.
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
Owner: the sea-level thread (last: "Build and test sea-level rise flooding"). Record: `benchmarks/slr/FASTLOOP.md` (A1-A7).

- Tide-gauge method passes held-out (slr-test1: 12 gauges). Philadelphia samples are not reached by the tide (report record F8).
- LaPlace box A7 FAIL: free outlets drained the box (FLD-E1), books 1.3e-4 / 2.0e-4, start-up wave 6 mm over.
- Next: rerun L1/L2 only after off-site outlets hold the edge level; rule "settled site depth within 0.05 m of still water".

## Core (shared solver, ingest, GPU)
Owner: thread "Fix shared FloodSim solver faults" (from 12 Dec 2026). EXP 700s. Record: `benchmarks/FINDINGS.md` (F1-F34), `benchmarks/physics/`.

- Open: FLD-E2 tide-edge books; coarse 2 m runs lose gutters and kerbs (F22); stage-ghost "stale water" claim checked and not real.
- EXP-2026-700 (12 Dec, done: probe confirmed the gauge cell is a wall at 4 m, open cell 5.7 m away): RT-3 03080000 "ends after step 1" is a run that finished all three steps
  (20.25 h = 3 x 405 min after the fill) and wrote no gauge_cells.json because its gauge got no watch (cell a wall,
  outside the area or off the grid; dropped silently). Fix on branch claude/core-gauge-watch-12120131:
  `steadyTest.gaugeSnap` (off), a start-of-run warning, run queues skip unfiled runs. Probe on THE-COW pending.
- BR-4 GPU still water (from Surge): not a bridge fault. The same basin drifts 6.28e-6 m/s with no loss and 6.37e-6
  with K 0.42 (bridge/RESULTS.md, 5 Dec, SwiftShader): the GPU solver's fp32 lake-at-rest floor on that bed sits above
  the registered 1e-6 rule. The registered fail stands; later bridge rules should be "loss on adds < 1e-6 over off".
- FLD-E5 SWMM outfall books, EXP-2026-701 (12 Dec, CPU, branch claude/core-outfall-books-*, on top of PR 73): half of
  it is SWMM's own convention. Water standing above the crown in a surcharged junction is stored at MIN_SURFAREA, which
  SWMM 5.1.013+ leaves out of its stored volume. `SWMM.continuity(rpt, swmm.shaft)` adds it back (off unless asked). It is
  exact with no outfall stage (unit test 62 % to 0.05 %) and takes six sandbox cases to within 0.06 %. The other half,
  the books at an outfall with an imposed stage (K1, K5, K9), is still open as FLD-E5b. No stub variant passes; outfallStub stays off.
- FLD-E5b, EXP-2026-702 (12 Dec, CPU): taking out the outfall half of the last pipe (L·a/2 at the imposed stage) moves
  every case the right way but does not close the books: 2 m stub K1 +0.08 %, K5/K9 -1.6 %; 0.5 m stub K1 -3.6 %. Pass
  line missed; kept as a reported term (`fullyCorrectedPct`, off by default). Next EXP-703: per-step outfall ledger.
- EXP-2026-703 (12 Dec, CPU): the unbooked outfall water is tide water entering the pipe's outlet end from the boundary,
  a nearly reversible function of outlet depth (~0.9 × L·a/2), not start-up or time-step drift. Books scored between two
  equal tide stages, with pipes below tide pre-filled, lose it. K-case -1.6 % remainder is mostly something else (next: K5
  per-outfall ledger). Chart project files flood-core/02-exp703-outfall-ledger.png.
- exp.py GPU-cap check: CHI PR 246 (use / raise verbs, gate refuses a spent cap).
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
