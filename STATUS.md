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
- **FLD-E6 Shallow overflow starved at bed steps.** Where a bed step taller than the flow sits just upstream of a lip
  (1 m lidar makes curbs, embankment edges and road shoulders steps), the CPU reference solver passes 0.57-0.95 of the
  ideal weir discharge at 5 cm head, falling with step height over head (Δz/H 1 → 0.95, 5 → 0.69, 20 → 0.57); the same
  rise ramped over 10 m gives 0.99-1.03 of the hydraulics reference. Halving the cell barely helps. Signature of
  hydrostatic reconstruction at large steps (Morales de Luna et al., arXiv:1210.6265). GPU path uses the same method,
  not run. Effect: shallow spills over sharp steps (curbs, canal and channel banks, embankment edges) run too slow; at the LaPlace
  L1 rim it costs only ~4 % (EXP-2026-603), so it is not L1's cause. EXP-2026-602,
  `node benchmarks/slr/sandbox/lip.mjs` and `lip-diag.mjs`. Owner: Core (shared numerics), with Sea-level rise.
- **FLD-E3 Synthetic drains.** Assumed grate positions recall 0.31 of real NYC basins (corner rule 0.63). Owner: Street ponding.
- **FLD-E4 Unsurveyed river beds.** No gauge-free predictor of bed depth found (P10). Product fallback: a stated ± range. Owner: River.

## 4. Active Research

See each type's section. Cross-type: how a replay initialises water when the start tide is already high (tidal note);
whether thin-sheet advance over flat streets is too slow (compound path check, sandbox case owed).

## 5. Active Experiments

| ID | Hypothesis | Stage | Owner | Status |
|---|---|---|---|---|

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
5. Surge: report layer from NHC worst-case maps, waiting on Kyle's call.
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
- Cycle 3 (from 11 Dec, `benchmarks/cycles/c3/STAGES-1-4.md`): EXP-2026-101 split the bed deficit into flight-day water depth
  (0.2-1.8 m) and D = DEM low minus flight-day water level (-1.5 to +1.2 m, the larger spread; NY, VA DEM above the water).
  EXP-2026-102: on that clean target a gauge-free depth has skill (Manning at NWM flight-day flow rho 0.70, BED-3 0.61).
  EXP-2026-103: DEM matches the lidar returns (no bridging); VA's offset was NWM flow error. EXP-2026-104: a gauge-free Manning
  carve cuts median bed error 0.60 to 0.42 m but over-digs at CA/WI (fail): the over-dig sits at gauges with raised controls.
  EXP-2026-105: mapped weirs/flumes/dams flag 1 of the 6 over-dig gauges (CA flume): FAIL. Bed stays measured-only; unsurveyed
  rivers keep the stated bed range. Open: a gauge-free way to find natural controls; NY unscored (no USGS days on its flight).
  Control research + hypotheses C1-C5: `benchmarks/cycles/c3/CONTROLS-RESEARCH.md`. EXP-2026-106: rating epoch (C3) fails.
  Stated level range for unsurveyed rivers (23 DEV gauges, 8 in 10: -0.36 to +2.13 m, model high): `c3/range/PROPOSAL.md`, ADOPTED by Kyle 12 Dec for reports (labelled 23 test rivers).
  EXP-2026-107 (held-out check of that range, 12 Dec): NO VERDICT. Only 3 of 8 fresh gauges passed the dry-run screen
  (1 gauge cell is a wall at 4 m, 2 no water at the gauge); pool exhausted; no full run, no level read, 5.5 GPU h. The 3 passers stay TEST.
  EXP-2026-108 (CPU): new pool at state cap 4 gives only 10 usable gauges (16 needed; 13 over the 20 M cell limit). EXP-2026-109
  (second held-out look, ~17-24 GPU h) withdrawn by Kyle 12 Dec: range stays in reports labelled 23 test rivers. 13 TEST sites unread.
  EXP-2026-110 (CPU, C2 gauge datum): line met only through the low-ground fallback (circular with the DEM); with real water
  returns only WI shows an offset. All 23 datums surveyed NAVD88. C2 dropped as a general cause.
  CYCLE 3 CLOSED 12 Dec 2026 (rotation). Final state: champion main c605000 unchanged; bed stays measured-only; unsurveyed
  rivers carry the adopted stated range (-0.36..+2.13 m, model high, 23 DEV rivers; no held-out support: EXP-107 no verdict,
  EXP-109 withdrawn by Kyle). Causes tested and dropped: NWM flow (103), mapped controls (105), rating epoch (106), gauge
  datum (110). Gauge-free Manning carve helps the median but fails worst sites (104).
  Open leads and what reopens them:
  - Natural hydraulic controls (riffles/sills) without a gauge: needs USGS station descriptions/manuscripts (not in the Water
    Data API) or field/drone survey at the 6 negative-D gauges.
  - Held-out check of the range: 13 unread TEST sites ready (3 EXP-107 P2 passers + 10 EXP-108); reopen only on Kyle's word
    (~17-24 GPU h); or when MAX_FINE rises, the 13 oversized EXP-108 gauges join.
  - WI 0.9 m gauge-vs-lidar water offset: needs a USGS level check or a new lidar flight.
  - NY unscored: needs USGS daily values on a lidar flight day (new lidar or recovered record).
  - Carve impact on water level never run on GPU: only if a gauge-free bed estimate passes its worst-site rule.
  - App: a gauge on a wall cell is dropped silently (core EXP-700 warning + gaugeSnap off by default).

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
Owner: "Improve storm surge flooding under the new standard" (11 Dec; before: "Build and test storm surge flooding").
Record: `benchmarks/surge/STAGES-1-4.md`, `FASTLOOP.md`, `STORM2-PLAN.md`; experiments FloodSim/EXP-2026-401 on.

- Sandy (DEV): split of each miss (chart `benchmarks/surge/results/11-surge-error-split.png`): gauge edge, edge error
  9.7 in vs FloodSim's own transfer 0.8 in (19 marks, 6 boxes); sensor edge 5.6 vs 2.9 in (8 marks, 3 boxes). The edge
  sea level sets the product number.
- EXP-2026-401 (done): one Sandy mark's noise ~1.3 in (low bound; ~1.7-2.4 in across sites), heavy tail. The 2.9 in
  transfer is not mark noise. Forecast (3-5 in) missed.
- Built behind switches (PR 65): `replayInflow`, `stageHead`, `edgeGaps` report, frozen scorer classes; wlGuard/wlBlend/wlLiftM test-only.
- EXP-2026-402 (done, PASS 11 Dec): stageHead gives the same answer on GPU and CPU (to the mm; off path bit-identical).
- EXP-2026-403 (done 11 Dec, verifier PASS WITH CAVEATS): at Westport the held-edge fix takes the wet marks from +0.16 to
  +0.01 m (forecast held); the design river inflow was not a material cause. `stageHead` stays off by default (candidate).
- Found and fixed (11 Dec, CPU tests): `replayInflow:'recorded'` ran silently with no river when the USGS 15-minute
  service timed out; it now falls back to daily means (`dailyFlows`) and warns. Not yet run in the app.
- EXP-2026-404 (done 12 Dec, verifier PASS WITH CAVEATS): at the Keyport bay box stageHead changes nothing (every mark
  <= 0.1 mm, whole map <= 1 mm). Not yet default: the Keyport creek pair (P6 said both sites) and the outer-ghost
  CPU/GPU difference (verifier, 403) come first.
- EXP-2026-405 (done 12 Dec, CPU T2): the GPU's outer stage ghost (second interior cell's velocity on a mirroring
  side) cannot reach the face flux: the inner ghost carries the edge velocity, so the limiter zeroes the slope. Copied
  into the CPU it moved no level by 0.05 mm (off and on, up to 3.1 m/s). No kernel change; caveat closed.
- stageHead: used in surge's own replay variants; not a global default (stage edges are shared with tidal and compound).
  The standalone Keyport creek pair is skipped as low-information GPU; the creek box runs with stageHead in later tests.
- EXP-2026-406 (done 12 Dec, T0): Michael 2018 split by location (TEST 202 / SEALED 278 marks, by 3x4 km cell);
  4 eligible TEST boxes, 3 picked (sites-michael.json). Physics pass line rests on 2 boxes: thin.
- Michael pin committed before any level read (benchmarks/surge/PIN-MICHAEL.md).
- EXP-2026-407 (done 12 Dec, CPU): Michael TEST half, sensor edge DOES NOT HOLD: non-wave marks gauge 16 in vs sensor
  24 in (11 marks, 5 cells; thin), open coast 19 vs 21 in; both edges read 16-19 in LOW. Michael has 21 sensors ~10 km
  from the marks (Sandy had 250 close by). No GPU step on Michael. SEALED half unread.
- EXP-2026-408 (done 12 Dec, CPU): CORA-shaped edge on Michael's TEST half DOES NOT HOLD (bays: gauge 16 in vs
  CORA 39 in, both low; CORA under-reads Panama City's peak ~0.7 m). No open edge source recovers Michael's local peak.
- EXP-2026-409 (done 12 Dec, CPU): NHC SLOSH MOM v4 as the report's surge envelope: 232 of 236 Sandy marks (CT/RI/MA)
  inside the worst modelled category and none deeper than it; generous (Cat 1 ~4 ft above Sandy). ENVELOPE HOLDS.
- EXP-2026-410 (done 12 Dec, CPU): same envelope at Michael's TEST marks (Cat 5 landfall): 114 of 114 inside, none
  deeper; Cat-1 map alone covers 80 %. Across both storms NHC MOM never under-called real water (346 marks).
- Next: Kyle's call on a report surge layer (NHC worst case by category at the house); surge replay stays a test tool. BR-4 still-water: Core logged it as the GPU's fp32 lake-at-rest floor (not a fault).

## Compound (rain + tide + river) and the one-run interface
Owner: the compound thread (last: "Build and test compound flooding"). Record: `benchmarks/compound/FASTLOOP.md` (A1-A10), `INTERFACE.md`, open PR 64.

- One-system sandbox: main 3 of 11 (stage 4/14, local 11/14 after F34); K7/K8/K14 unexplained.
- Hamilton Beach 29 Sep 2023: C = max(R, T) (no addition); bay-gauge edge (Rockaway Inlet) passes A9, 4.33 to 1.89 in on 5
  sensors (DEV, one box). Rain used 157 mm vs gauge-corrected MRMS 165 mm.
- A10 order: inputs, then components (tide-only on dry tides, rain-only inland), then coupled, then held-out (3+ boxes).
- Owed: sandbox case for thin-sheet tide advance over a flat street (102nd St).

## Sea-level rise
Owner: the sea-level rise thread of the current cycle. Cycles 1-3 CLOSED (12-16 Dec 2026). **Cycle 4 ("Improve sea-level rise flooding for the Northeast", 16 Dec 2026)**: EXP 610-612, region northeast-1. Record: `benchmarks/slr/FASTLOOP.md` (A1-A7), `benchmarks/slr/northeast/`, `benchmarks/slr/REPORT-RULE.md` (proposed), experiments 600-612.

Cycle 4 (16 Dec 2026, northeast-1)
- EXP-2026-610 (T0, cloud): where the daily high tide reaches land, connected fill on the 3DEP 10 m DEM, NOAA MHHW +
  2022 Interagency rise. Land reached at 2100 Intermediate: Philadelphia 6.8 km², Camden County 5.2, NYC 35.5 (bathtub
  would add 2.5 / 1.9 / 4.9 km² of unconnected low ground). Top hollows re-measured on 1 m lidar: Philadelphia (Eastwick /
  Tinicum, S 2.08 m, ~2 M m³; south Delaware front) and Camden (Cooper River mouth, Pennsauken) hold within 0.12 m;
  NYC (Staten Island east shore +0.18 m, Broad Channel +0.56 m) do not. PASS PA/NJ, FAIL NYC on the 1 m line: in NYC
  spill levels must come from 1 m lidar. Chart `benchmarks/slr/northeast/results/exp610-northeast-screen.png`.
- EXP-2026-611 (T1): the independent inertial reference on 2 m mean cells is within 11 % of 1 m at LaPlace (1.01× with
  θ 0.7), ~10× cheaper: the fill-time estimator. 2×2 max cells fail (4× slow).
- EXP-2026-612 (T2): Staten Island east-shore hollow (S 1.96 m, 126k m³) under July 2025 tides + 2100 Int rise. Planted
  check first FAILED at θ 1 (the reference sloshes in deep ponds; A1: θ 0.7, de Almeida 2012, passes). Typical tides put in
  0.6-2.9 %, spring tides ~34 % each; intake ∝ head^3.3; full in ~3 weeks of a summer month with no drains. FAIL by the
  letter on peak wet surface (2.32 m after the ebb: steep-cell overshoot of the reference, above even the highest tide);
  volume level stays 0.22 m below S. Chart `benchmarks/slr/northeast/results/exp612-staten-island-tides.png`.
- Report rule written, PROPOSED (`benchmarks/slr/REPORT-RULE.md`): reach by connected fill on 1 m lidar; open ground =
  bathtub; behind a spill, bathtub at W is an upper bound and the long-run level is the spill level, filled at a rate set
  by the spring tides; estimate per place with the 2 m reference (volumes only). Needs a CHI D97 amendment and Kyle's OK.
- Nothing kept or pinned; no engine code changed. Next: locate the 612 overshoot cells (cheap); Philadelphia Eastwick
  hollow under tides (2.0 M m³, 280k 2 m cells: ~6 h CPU on THE-COW, not cloud); a measured tide-on-land fill in NYC
  (FloodNet, with the tidal thread) to test the rule; Core's GPU `stageEdge` (EXP-710) recheck on a saved tide-on-land
  case (LaPlace L1) before tide-on-land GPU runs.

Cycle 3 (16 Dec 2026, closed early for the operating-system rollout; written up here by cycle 4)
- EXP-2026-607 (T1): the champion's sheet front on a flat Manning strip is within 3 % of an independent zero-inertia
  reference (`sandbox/refs/zeroinertia.mjs`): flat ground is crossed in minutes, not weeks.
- EXP-2026-608 (T0): no internal sills; 98 % of the 20,391 m³ LaPlace hollow lies behind ~127 m of rim at 1.866 m
  (4.4 cm head). A weir estimate (~2 m³/s) is wrong: friction across the plateau behind the rim controls.
- EXP-2026-609 (T2): an independent local-inertial model (`sandbox/refs/inertial2d.py`) on the same hollow: 431 m³ in 2 h
  vs the champion's 341 (1.26×), same wet bands. VERDICT: the slow fill is the physics (fill ~4 days, n 0.02-0.07 gives
  2-7). Cycle 4 re-check with the stable θ 0.7 form: 279 m³ (champion 1.22× faster); the verdict holds either way.
- EXP-2026-606 (thinFilm on the real hollow): result not filed on any branch; superseded by 609 (withdrawn).

Cycle 2 (12-16 Dec 2026)
- EXP-2026-602 (T1/T2 CPU, 0 GPU): is L1's slow fill over a 5 cm lip physics or numerics? Both. FAIL on the short-crest
  line (0.70-0.83 of the hydraulics reference); the long grass crest passes (0.90-0.92). Physics: a 5 cm overflow across
  60 m of grass passes about a seventh of a weir's discharge. Numerics: a one-cell bed step before the lip costs up to
  43 % more, growing with step height over head (FLD-E6, Core). Chart `benchmarks/slr/sandbox/results/lip-result.png`.
- EXP-2026-603 (T0, cloud, 3DEP 1 m): the LaPlace lip is a long flat rim (355 faces at 1.86-1.91 m, lowest 1.866 m),
  not a notch, with gentle approaches (Δz/H median 0.7): FLD-E6 costs ~4 % there, so it is not what kept L1 dry. Physics
  allows ~0.4-0.7 m³/s into the hollow (fill in ~8-14 h); L1 managed ~0.03. Open (H-d): the ring's canals on the lake side
  of the rim had not reached ~1.87 m for most of the run, so there was no head. Chart `benchmarks/slr/results/lip-profile.png`.
- EXP-2026-604 (T0 readout of L1's saved grids, THE-COW): H-d dropped. The rim was wet within minutes and the water beside
  it held 1.89-1.91 m all run; same hollow (20,338 m³). At 12 h the hollow held 6 % of still water, and the wet share falls
  from 95 % just behind the rim to 17 % at 30-60 m: the fill is lost or slowed on the flat field behind the rim (H-e).
- EXP-2026-601 closed in exp.py (THE-COW, 12 Dec).
- EXP-2026-605 (T2, THE-COW CPU, 53 min): the real hollow on the champion CPU solver, rim held at 1.91 m, fills at
  ~170 m³/h with no infiltration (341 m³ in 2 h; 1.8 mm/h infiltration: 328 m³), the same order and pattern as L1 on the
  GPU. So infiltration (H-e1) and the GPU path are ruled out; H-e2 stands: shallow sheet flow across the flat field is
  what is slow, either physics or the thin-film numerics (F26 `thinFilm`, off by default, not tested here).
- Cycle 2 in one line: L1's dry site is a slow fill on the flat field behind the rim, reproduced by the champion; not the
  outlets (cycle 1), not the lip shape or FLD-E6 (602-603), not missing head (604), not infiltration or the GPU (605).
- NEXT (top lead for cycle 3): EXP-2026-606 proposed, case A with `thinFilm` (CPU ~1 h, standing approval). Pass ≥ 2×
  → recommend `thinFilm` for tide-on-land runs + GPU parity (Core); < 1.3× → treat as physics and write the report rule
  (bathtub = upper bound for holds shorter than the fill time) with a fill-time estimate per hollow.


Final state
- Tide-gauge still water: passes held-out (slr-test1, 12 gauges; TEST spent, no SEALED set drawn). Report record F8 is gauge-based; the Philadelphia samples are not reached by the tide.
- Tide on land (LaPlace box, `coastSpill` 1.76): EXP-2026-601 (drains off, verified) passes at a lake 0.8 m above the lowest way in (L2: site 1.087 vs 1.09 m still water) and fails within 12 h at 5 cm above it (L1). The site hollow was still filling at ~1.2 cm/h, so roughly a week to still water. Elsewhere the run matches the fill (81 % of the mismatch is one patch at the site). Near a spill level, bathtub is the upper bound for a finite hold.
- Free off-site outlets below the tide are a sink (FLD-E1): the `shoreOutfalls` gate holds level but leaks at start-up (FLD-E5, EXP-2026-600). Tide-on-land runs use drains off until FLD-E5 is fixed.
- Nothing kept or pinned from this cycle. No engine code changed (sandbox `benchmarks/slr/sandbox/run.mjs` added).

Open leads (owner if not this type)
- FLD-E5 gated outfall: start-up forward leak (Core) and SWMM books on tide outfalls (Core EXP-70x; no stub variant fit for runs).
- FLD-E2 tide-edge surface books, GPU only so far (Core).
- Start-up wave (5.6 cm overshoot, no surface `stageRamp`). Infiltration under a held tide: small for the fill (605).
- FLD-E6 shallow overflow starved at bed steps (Core): matters where 1 m lidar puts steps several times the head before a spill.
- EXP-2026-606 thin-film fill: withdrawn (superseded by 609).

What would reopen it
- A place with tide edge cells (edgeCells > 0) entering a report (Louisiana tract, any coastal order), or a buyer-facing sea-level claim needing a SEALED gauge read.
- A fix to FLD-E5, so drains can stay on in tide-on-land runs, or storm surge / compound needing long holds near a spill level.
- A new NOAA sea-level scenario release or a tide-gauge datum change.
## Core (shared solver, ingest, GPU)
Owner: none standing; the coordinator assigns. Record: `benchmarks/FINDINGS.md` (F1-F34), `benchmarks/physics/`.

- Open: FLD-E2 tide-edge books (GPU only?); FLD-E5 gated-outfall leak and SWMM books (EXP-2026-600); FLD-E6 bed-step starvation (EXP-2026-602); coarse 2 m runs lose gutters and kerbs (F22); stage-ghost "stale water" claim checked and not real.
- EXP-2026-513 side finding (compound, 12 Dec): `decodeWindow` refused gauge-corrected GRIB2 hours packed as 8-bit grey PNG (40 of 836 hours over Beach 35 St, 2023-2026), which would stop a historic build. Fixed: 8-bit grey accepted; every file that read before reads the same.
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
- 11 Dec 2026 (sea-level rise thread, for Core): surface books with a tide edge close on the CPU reference (compound sandbox, 40 runs, 8e-16 to 3e-12) but miss on every GPU tide-edge run (35 runs, 2e-6 to 2e-4). Suggests the GPU path (fp32 sums or edge accounting there), not the stage-edge method. A small GPU-vs-CPU tide box in `test:gpu` would separate the two. Chart: project files flood-sea-level/stage2-diagnosis.png.
- 11 Dec 2026 (sea-level rise thread, for tidal + compound): EXP-2026-600: a tide-gated off-site outlet (`shoreOutfalls` form) whose gate is shut from t=0 still passes 77 m³ in the first 30 min of an overland-tide sandbox, with SWMM continuity -15.8 % (83 in, 19 stored, 77 out). Same family as the TSH3 / K7 / K14 pipe books? Case: `node benchmarks/slr/sandbox/run.mjs --cases gated` (~2 min).
- 11 Dec 2026 (sea-level rise thread, FLD-E5 follow-up with compound's stub lead, PR 73): on the gated repro a 1-2 m outfall stub takes SWMM books from -15.8 % to +1.4/+1.7 %, but the start-up leak through the shut gate stays (77 to 93 m³). Neither outfall depth nor a FIXED stage in the .inp changes it. So FLD-E5 is two items: (i) books from the last pipe's half-volume (compound fix), (ii) forward flow through a shut gate while the sag fills (open). Switches SLR_STUB / SLR_FIXED / SLR_OUTDEPTH in `benchmarks/slr/sandbox/run.mjs`.
