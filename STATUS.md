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
  STANDARD CYCLE 2 (from 12 Dec 2026, thread "Improve river flooding, cycle 2", `benchmarks/cycles/c4/STAGES-1-4.md`):
  - D1: the low readers CO and SD sit inside the model's own ±50 m level spread (steep: 30 m of gauge position = 2.0 / 0.5 m)
    and measure in sections 12-25× smaller than the model channel (gauge control sections). CA = flume, RI = structure. The
    "natural controls" lead is mostly a gauge-site property; demoted. Chart `c4/lowreaders/lowreaders.png`.
  - D2: the stated range was measured at 0.5-2 × Q2; flood-flow transfer untested. Jarrett n (H5) dropped on paper.
  - EXP-2026-111 (T2 CPU): 1D backwater forecast of the G36 carve drops FAIL (2 of 4). No 1D forecasts for a reach carve.
  - EXP-2026-112 (CPU, THE-COW): 22 of 23 DEV gauges have an observed flood-peak stage at >= 2 × Q2 (57 peaks): GO.
  - EXP-2026-113 (CPU): only 3 gauges have such a peak inside the saved runs' flow range: no verdict (the 3 agree within 0.30 m).
    Reading the range at flood flows needs steady steps at the observed peak flows (GPU, proposal next).
  - EXP-2026-114 (GPU probe, 1.09 h): FAIL, water leaves the RT-3 boxes' sides at flood peaks (PA 30 % lost at 478.6 m³/s).
    The range keeps its "checked near bankfull flows" label; a flood-flow test needs boxes cut for the peak (more GPU, Kyle-sized).
    Tool gaps found: `steady` ignores outlet vs inflow; edge counts are whole-run; run-dry.mjs hides "Land cover unavailable".
  - EXP-2026-115 (CPU sizing, 16 Dec): only 3 of 14 gauges hold a flood peak inside a box (PA, WV, CA); 11 fill the valley past
    the 1,500 m half-width cap. No flood-flow T4 (needs >= 6). Reopens only with valley-wide boxes (4 m cells or a higher cell limit).
  STANDARD CYCLE 2 PAUSED 16 Dec 2026 (coordinator: company operating system rollout, PA/NJ focus). Champion unchanged (main);
  no model switch added. Open for a new river agent: (1) valley-wide boxes for the flood-peak check (4 m cells or higher MAX_FINE);
  PA 01452000, WV 03202750, CA 10265150 already fit (1.15 GPU h); (2) tool gaps for Core (steady ignores outlet vs inflow, edge
  check whole-run, run-dry hides land-cover failures); (3) reach-long gauge-free carve (H1) has no CPU forecast tool (EXP-111).
  PA 01452000 and the NJ/PA DEV gauges are the natural start for the regional focus. Work in FloodSim PR 84.
  NORTHEAST CYCLE (16 Dec 2026, thread "Improve river flooding for the Northeast", `benchmarks/cycles/c5/`, branch jylcro, includes PR 84):
  - EXP-2026-116 (T0, NWPS metadata): 10 non-tidal in-region gauges (Philadelphia 5, Camden 4, NYC 1: Bronx; other NYC gauges tidal).
    Bucket file `c5/inventory/gauges.json` fixed before any level read: DEV Pennypack 01467048, GEH Sicklerville 01410784, Bronx 01302020;
    the other 7 in-region gauges are TEST (never read). 01474501 and Darby at Eastwick are tide-affected (unfit for a steady test).
  - EXP-2026-117 (T1, RT-3 rules on 22 DEV sites): only 2 pass, both Great Egg Harbor (Sicklerville in Camden; Folsom, edgeLow 981).
    The region's limit is the record: urban gauges are rarely measured near bankfull (Pennypack 1, Cobbs 0 at >= Q2/2); dams/weirs drop
    Bronx, Hackensack, Rancocas.
  - EXP-2026-118: clean annual peaks rescue Pennypack (27 peaks) up to the builder; URBAN/UNKNOWNREGULATION qualifiers drop every peak at
    Rahway and Neshaminy (a rule question, not changed).
  - EXP-2026-119: opt-in `RT_PEAKREF` in rt3/build.mjs (off = byte-identical). Pennypack passes P1: 2.4 M cells, edgeLow 0, ~0.26 GPU h.
  - EXP-2026-120 PROPOSED (T3 GPU probe, ~1.4 GPU h, coordinator): P2 + P3 at Pennypack and Sicklerville, read against band80.
  CYCLE CLOSED 16 Dec 2026 after 4 experiments. Champion unchanged. Next river agent: run EXP-120 once approved; then, for the release
  test, the 7 in-region TEST gauges need the same peak route (EXP-118/119 rules) and a Kyle-approved look. Open rule question: whether
  URBAN / UNKNOWNREGULATION peak qualifiers should drop a peak (new proposal). Philadelphia's big river (Schuylkill 01474500) sits on
  Fairmount Dam's pool: river flooding there is a dam-and-tide case, not an RT-3 reach.
  PROBE CYCLE (16 Dec 2026, thread "Run the Northeast river level probe", branch 0znil8 on top of 9tf52h/jylcro):
  - EXP-2026-120 (T3 GPU, 1.46 h): NO VERDICT, one site. Pennypack 01467048: top step (227.4 m³/s) loses 8 % out the side (not scored);
    13 of 27 clean peaks readable (63-118 m³/s), median e +1.43 m: inside band80, outside band50 (model high, like the PA bed deficit).
    Sicklerville not run (filed plan ~3.9 GPU h). Scored by an independent verifier (`c5/exp120/01467048/verify/`).
  - Tool bug found and fixed: `tools/osm_local.py` took the smallest covering state extract (NJ for a Philadelphia box: 0 buildings,
    0 roads). a2f857c reads every covering extract. Border builds made with local OSM before this may lack buildings and roads.
  - Measured GPU rate: 14.4 s per M cell per simulated hour at 4 m, 26.1 at 2 m (P1 estimates were 2-3x low).
  - EXP-2026-121 (0.76 GPU h): NOT SCORED. Short box held water (no side loss), but the falling step 3.5 m³/s never settled in
    300 min: the flat floodplain wetted at 14.6 was still draining. Lesson: falling steps on Coastal Plain floodplains need drain time.
  - EXP-2026-122 (ran as 122-r2, 1.07 GPU h): rising steps both settled (outlet 98-100 %), but a registered not-scored trigger fired
    (gauge-reading gap 540 s > 3 x median 89 s, inside the long hold, not in a read window). Not scored; Sicklerville dropped this cycle.
  PROBE CYCLE CLOSED 16 Dec 2026 after 3 experiments (3.29 GPU h). Champion unchanged. The range has one in-region read: Pennypack
  +1.43 m (in band80, outside band50). Next river agent: (1) register, before any run, a frames rule tied to the read windows and the
  rising-step order for flat floodplains, then one Sicklerville run (~1.1 GPU h on the EXP-121 box); (2) the 7 in-region TEST gauges
  for the release test need the peak route + Kyle's look; (3) queue: use only CHI PR 251's gpu_queue, no queue_ahead scripts.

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
Owner: the sea-level thread (last: "Build and test sea-level rise flooding"). Record: `benchmarks/slr/FASTLOOP.md` (A1-A7).

- Tide-gauge method passes held-out (slr-test1: 12 gauges). Philadelphia samples are not reached by the tide (report record F8).
- LaPlace box A7 FAIL: free outlets drained the box (FLD-E1), books 1.3e-4 / 2.0e-4, start-up wave 6 mm over.
- Next: rerun L1/L2 only after off-site outlets hold the edge level; rule "settled site depth within 0.05 m of still water".

## Core (shared solver, ingest, GPU)
Owner: none standing; the coordinator assigns. Record: `benchmarks/FINDINGS.md` (F1-F34), `benchmarks/physics/`.

- Open: FLD-E2 tide-edge books; coarse 2 m runs lose gutters and kerbs (F22); stage-ghost "stale water" claim checked and not real.
- EXP-2026-513 side finding (compound, 12 Dec): `decodeWindow` refused gauge-corrected GRIB2 hours packed as 8-bit grey PNG (40 of 836 hours over Beach 35 St, 2023-2026), which would stop a historic build. Fixed: 8-bit grey accepted; every file that read before reads the same.
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
