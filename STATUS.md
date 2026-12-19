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
| Compound (rain + tide) | Experimental | Low | one box (Hamilton Beach), one storm: bay-gauge edge 4.33 to 1.89 in, 5 sensors, DEV; 102nd St miss traced to synthetic drains (EXP-2026-500) |
| Sea-level rise, still water at tide gauges | Independently Validated (narrow) | Medium | held-out 12 gauges pass (today's level 0.022 m high); overland tide on land (LaPlace) failed its rule |
| What-if emulator | Numerically Verified | Medium | both fixed rules pass against its own FloodSim runs; not against observations |

## 3. Known Errors (cross-type)

- **FLD-E1 Free off-site outlets drain tide boxes.** LaPlace runs lost 0.84-1.12 million m3 in 12 h through 16 outlets
  below the tide; Hamilton tide-only lost 0.30 million m3. Fix exists behind `shoreOutfalls` (tidal); not default.
  Owner: Compound (interface), with Tidal and Sea-level rise.
- **FLD-E2 Tide-edge surface books** 2e-6 to 2e-4. Cause unknown. Owner: Core.
- **FLD-E4 Synthetic grate in the water (from compound EXP-2026-505, 12 Dec; EXP-205/207 16 Dec: 56-99 % of capture in tidal boxes, guard `gutterDrop` built off by default, Hamilton T3 owed by tidal/compound).** src/drainage.js puts a synthetic grate on the lowest non-building cell within 3 cells of its street node (`lowest(n.p, 3)`), with no water-mask or height guard. At Hamilton Beach two such grates sat on the canal bed (-1.62 m) and took 56 % of all inlet capture in a tide run. Owner: Street ponding (drain settings). Guard to be proposed and tested before any change.
- **FLD-E3 Synthetic drains.** Assumed grate positions recall 0.31 of real NYC basins (corner rule 0.63). Owner: Street ponding.
- **FLD-E4 Unsurveyed river beds.** No gauge-free predictor of bed depth found (P10). Product fallback: a stated ± range. Owner: River.

## 4. Active Research

See each type's section. Cross-type: how a replay initialises water when the start tide is already high (tidal note);
whether thin-sheet advance over flat streets is too slow (compound path check, sandbox case owed).

## 5. Active Experiments

| ID | Hypothesis | Stage | Owner | Status |
|---|---|---|---|---|
| FloodSim/EXP-2026-201 | Inlet positions explain the too-deep group; drains-off bound for the too-dry sites | T3 (CPU) | Street ponding | done 12 Dec: P1 fail as written (corner = real at all 3), P2 inlets not ruled out |
| FloodSim/EXP-2026-202 | Intake per real basin too high (Bell) without undoing Linden | T3 (CPU) | Street ponding | done 12 Dec: FAIL (Bell 4.9 in at x0.25, Linden +4.1); intake cut dropped as a global fix |
| FloodSim/EXP-2026-203 | 2 m ground erases kerb pockets at the sensors | T1 (static) | Street ponding | done 12 Dec: dropped at Bell, Wallabout (1 m holds 0 in more) |
| FloodSim/EXP-2026-204 | Full or backing-up sewer at the too-dry sensors (H4) | T3 (CPU) | Street ponding | done 16 Dec: FAIL (half pipes wet Bell 9.8 in but Wallabout 5.5 vs 18.1, Linden 14.6); H4 dropped as a global fix |
| FloodSim/EXP-2026-205 | Grates in water / > 0.3 m below their node (FLD-E4) | T0 | Street ponding | done 16 Dec: PASS (56-99 % of capture at Hamilton; ponding <= 2.5 %) |
| FloodSim/EXP-2026-206 | Sensor position and FloodNet datum (H7) | T1 | Street ponding | done 16 Dec: Bell explained by datum (12.7 vs 11.1 in); Wallabout dropped (6.7 vs 18.1) |
| FloodSim/EXP-2026-207 | gutterDrop guard sandbox | T2 | Street ponding | done 16 Dec: PASS, off by default |
| FloodSim/EXP-2026-208 | Catchment cut by the 600 m box (H8) | T0 | Street ponding | done 16 Dec: dropped (95 % inside) |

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
  Sicklerville cycle (16 Dec, thread "Score the Sicklerville river test", `benchmarks/cycles/c6/`): EXP-2026-123 PASS, a frames rule
  tied to the read windows (`c6/frames.mjs`, registered first, 8/8 planted faults). EXP-124 and EXP-125 (same run as EXP-122-r2) both
  STOPPED AT THEIR GPU CAPS (1.5 h, 2.0 h): the 22 h low fill took 3817 s and 6492 s against r2's 2453 s, wall-clock bound with the GPU
  mostly idle; the steps run fast. NOT SCORED; Sicklerville closed for the probe. Checkpoints kept in the project (19.1 h and 11.2 h
  step time). Next: why the fill is wall-clock bound (CPU load on THE-COW?), and a checked resume path for steady-fill runs in the
  RT-3 runner, then resume the 19.1 h checkpoint (minutes of GPU). Pennypack's +1.43 m (EXP-120) stays the only Northeast read.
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

  RIVER CYCLE c7 (17 Dec 2026, thread "Improve river flooding, next cycle", `benchmarks/cycles/c7/`, branch x81oxb, includes PR 120):
  - Cause of the slow fill found: the fill (app/map.js warmUp) dispatched 64 solver steps per 2 s inflow exchange whatever the step
    needed; steps past the target are zero-length but run every kernel. URL switch `fillK=sized` (src/steady.js fillBatchK, as the run
    loop sizes batches), OFF by default.
  - EXP-2026-126 (T2 cloud): water state and books byte-identical with the switch; only the GPU tile scratch list differs, which also
    differs between two identical runs. FAIL as written (that buffer; 2.1x < 3x fewer steps on the deep synthetic case). Switch stays off.
  - EXP-2026-127 (T2 GPU, 0.24 h, THE-COW idle): Sicklerville fill hour 302 s at K 64 vs 18.1 s sized = 16.7x. A 22 h fill would take
    ~400 s, not 2,453-6,492 s. Host-load hypothesis not measured (arms skipped at cap); idle K 64 was as slow as EXP-125, so load is not
    supported as the cause.
  - Resume path built: `prepareRun(r, { resume: true })` skips the fill, the checkpoint's `run.warm` goes back before the fingerprint
    check, `window.__floodsim.resumeRun()` for runners (c7/exp129/run-resume.mjs). Unit tests pass, npm test 65/65. EXP-128 (component
    equality test) and EXP-129 (finish EXP-124 from its 19.1 h checkpoint, `runs/_checkpoint.aside-202740`, untouched) NOT RUN.
  PAUSED 17 Dec 03:04Z by Kyle (all models, reorganization). Next when reopened: run EXP-128 (cloud, ~20 min), then a T3 on a real
  project, full run with and without fillK=sized compared (outputs equal), to make sized the default; then EXP-129 (minutes of GPU).
  Input debt for river stays as before: riverbed depth (measured only), gauge-site controls; Northeast clean gauges are 2 (Pennypack, Sicklerville).

  PIN C, PHILADELPHIA RIVER (from 17 Dec 2026, thread "Get Philadelphia river flooding to its exam", `benchmarks/cycles/c8/`, branch
  mls5pz, includes PR 126; CHI `docs/standards/VALIDATION-MODE.md` section 6). Pinned: yes. Freeze 28 Jan 2027, mid-pin check 15 Jan.
  Exit: >= 2 in-region gauges scored inside the registered band, or "no clean test exists" if fewer reach a score within cap
  (<= 2 GPU h per run, <= 6 GPU h total). Blocker now: the steady fill waits with the GPU idle (14 %) at low flow; Sicklerville = no clean test exists (EXP-133). One in-region gauge scored (Pennypack). EXIT LINE MET ON DEV 17 Dec: Pennypack +1.43 m and Sicklerville +0.17 m inside band80. TEST exam EXP-2026-137 (17 Dec, Kyle): all 7 in-region TEST gauges fail the unchanged EXP-117 screen (Frankford NGVD29 datum; Pennsauken, Cooper dams/culverts; Blue Anchor scatter; Darby no measurements; Schuylkill x2 area) = NO CLEAN HELD-OUT TEST EXISTS in region; A2: 13 nearby TEST gauges also all fail (5 only on < 3 high direct measurements, which the EXP-118 peaks route could reopen as a new rule); 0 GPU h; TEST gauges unspent. Pin C GPU ~4.5 h. PIN C CLOSED 17 Dec 14:56Z (Kyle card): frozen at this state until 28 Jan 2027; pin GPU ~4.5 h of 6. REOPENED by Kyle 15:54Z for the Schuylkill (EXP-137 A3-A7, EXP-2026-138): scored run NOT SCORED (gauge section carries 63 % of the flow, outlet 92 %; the river splits at the Fairmount Water Works and the dam); no level read, gauge unspent; Schuylkill = no clean test with this method. Pin GPU ~5.6 h. Kyle 20:39Z: step 1 = EXP-2026-139, the EXP-118 flood-peaks route on the 5 nearby TEST gauges (Mantua, Pequannock, Rockaway, Red Clay, Manasquan), rule pushed first, sized GPU request to Kyle before scoring. Step 2 (noted, after the 15 Jan review unless Kyle wants it sooner): a Schuylkill test that sums the flow across both channels at Fairmount Dam (CHI CHANGE-REQUESTS row). EXP-2026-139 DONE 18 Dec: of the 5, Mantua/Rockaway fail (c), Pequannock no peaks; Manasquan 01408029 (short box ds 3) scored INSIDE band80, median e +0.202 m (26 points, independent verifier); Red Clay 01480015 NOT SCORED (step 1 outlet 94.5 %, side spill), kept unspent for a rerun after the spill fix (Kyle). Exam outcome: NO CLEAN TEST EXISTS (1 of 2). 5.36 GPU h. Open: ~10 min main-thread block at each run start (function not found). EXP-2026-140 (18 Dec, Kyle 04:35Z): opt-in RT_CORRIDOR_CAP widened the Red Clay box to 2-3 km; no plan met P1 with edgeLow <= 1000 (floodplain joins the White Clay/Christina lowland), so Red Clay = no clean test exists with this fix, 0 GPU h, gauge unspent; exam stays no clean test exists. EXP-2026-141 (Kyle card 12:57Z, CPU plan only): opt-in RT_JOIN adds White Clay Creek (01479000, junction 1,461 m below the gauge); none of 6 plans qualifies (edgeLow 4,994-8,613, main left bank), outlet at sea level (tidal); Red Clay = no clean test exists with this design, 0 GPU h, gauge unspent. Post hoc: counted on the ring boundary only, leaks are 608-1,149 (the counter over-states for a joined corridor); EXP-2026-142 (Kyle card 13:10Z, CPU): opt-in steadyTest.inflow2 (second steady inflow), RT_JOIN_SNAP, edgeLowRing; boundary leaks 725 pass, but White Clay runs north at its cut (never crosses the west side) and the outlet lands on that same west side: stage 2 stops, Red Clay = no clean test exists with this design, 0 GPU h, gauge unspent. EXP-2026-143 (Kyle card 13:37Z + typed GPU 13:53Z): layout 4 (outlet cut; Red Clay north, White Clay west, outlet south, 7.33 M cells) qualified on CPU; timing + scored run 1.67 GPU h; NOT SCORED (outlet section passes only 39-41 % of both inflows; White Clay's water leaves by the free edges); Red Clay unspent; this line stopped. EXP-139 exam stays no clean test exists.
  - 19 Dec 2026: EXP-2026-144 Red Clay 01480015 blind score (A3 held tidal edge + A4 outlet measure, Kyle cards 12:39Z/16:23Z): median e +0.619 m on 24 peaks, inside band80 and band50 (independent verifier, 516fe9ef). With Manasquan (+0.202, EXP-139) two blind in-region gauges in band80, on two layouts; pin exit = Kyle's call (coordinator). DATA BUCKETS (coordinator 16:39Z, Kyle asked to rerun on used gauges): Red Clay 01480015 and Manasquan 01408029 are SPENT TEST -> DEV from 19 Dec (fit/check the EXP-2026-146 carve rule on 4 DEV sites: Pennypack, Sicklerville, Red Clay, Manasquan); any new score on them is DEV, never blind; the final grade of a fixed model needs fresh in-region gauges. EXP-2026-146 proposed (high bias vs flight-day bed depth, CPU).
  - EXP-2026-128 PASS under A1 (cloud): stopped + checkpointed + rebuilt without fill + resumed = unbroken run (buffers but TL, clock,
    step count, books identical).
  - EXP-2026-129 WITHDRAWN before running: the checkpoint fingerprint includes the app commit, so EXP-124's older checkpoint would be
    refused. Sicklerville gets a fresh sized-fill run instead (~1 GPU h, proposal after EXP-130).
  - EXP-2026-130 PROPOSED (T3, cap 1.5 GPU h, coordinator): Pennypack full runs, fillK 64 vs sized (fill switch) and sized unbroken vs
    stopped + resumed (resume path), judged by `c8/exp130/compare.mjs` (planted-fault checked).
  - Report wiring (step 3) done on the CHI side: D103, record F9 (CHI PR 264), not assessed until a place runs river inflow.
  - EXP-2026-130 STOPPED AT CAP (1.50 GPU h, run FLOOD-PHL-20261217-0001), NOT SCORED: the estimate left out the 11.67 h fill (3,057 s at
    K 64; compute-bound at 227 m3/s, so sizing saves little at this flow). Killed-before-scoring incident. EXP-2026-131 PROPOSED (cap 1.9):
    same project, fill set to 1 h in the page, arm 1 K 64 vs arm 2 sized + stop + resume, joint pass line.
  - EXP-2026-131 FAIL as written (0.62 GPU h, run FLOOD-PHL-20261217-0002): resume accepted, 16 of 17 outputs byte-identical, gauges within
    1 mm; max_speed.asc (2.9 % of cells) and the edge-outflow books (1e-7) differ. Post hoc: both are read on wall-clock frame times. Sized
    stays off; resume not cleared. EXP-2026-132 (control: identical default run twice, 0.3 GPU h) proposed, not approved.
  CYCLE CLOSED 17 Dec ~06:30Z (4 experiments: 128 pass, 129 withdrawn, 130 stopped at cap, 131 fail as written; 2.12 GPU h).
  - EXP-2026-132 PASS (0.30 GPU h, run FLOOD-PHL-20261217-0003): two identical default runs differ in the same two outputs by the same
    order (max_speed 6.28 % of cells vs 131's 7.16 %; outflow 0.29 vs 0.92 m3). EXP-131 PASS under its pre-written A1: resume path
    CLEARED (same commit + code diff only); fillK=sized CLEARED but OFF by default (slower at high flow, 16.7x faster at low flow).
    Known limit: max_speed.asc is a frame-sampled maximum (~0.3 m/s run to run in ~6 % of wet cells).
  - EXP-2026-133 APPROVED (cap 1.0 GPU h, coordinator, one run): Sicklerville scored with the sized fill, EXP-124's pass line. Pin GPU so far 2.42 of 6.
  STRETCH CLOSED 17 Dec ~07:00Z.
  - EXP-2026-133 STOPPED AT CAP (1.00 GPU h, run FLOOD-CAM-20261217-0002), NOT SCORED: the 22 h sized fill took 3,120 s (142 s/h; the
    estimate used EXP-127's 18 s/h from another project build). GPU 14 %, CPU 4 % during the fill: waiting, not computing (cause untested).
    Sicklerville = "no clean test exists" for pin C (one-run rule). Pin GPU 3.42 of 6.
  - EXP-2026-134 (cloud, done): one submit per 2 s window in both fill modes, so no submit storm there (front not reproduced; weak kill).
    EXP-133's page-log times are collection times (30 s batches). EXP-2026-135 APPROVED (cap 0.8 GPU h, coordinator 08:23Z): fillTrace on the exact build.
    Rule from tonight (coordinator 08:05Z): every GPU estimate is built from timings on the same project build.
  - EXP-2026-135 (0.19 GPU h, run FLOOD-CAM-20261217-0003): on the EXP-133 build K 64 fills at ~80 s per hour (GPU 66 %); sized is fast
    for hour 1 only (23 s) then 130-152 s per hour: the same windows and steps, but each GPU-to-CPU round trip pays ~35-40 ms once the
    GPU idles at a low clock (post hoc: power state under light load). EXP-127's 18 s/h was hour 1 only. sized stays OFF for long fills.
  - EXP-2026-136 PASS (0.89 GPU h, run FLOOD-CAM-20261217-0004, K 64, same build): 6 of 7 direct measurements readable, median e
    +0.167 m (band80 yes, band50 no, just under), independent verifier. Pin GPU ~4.5 of 6.
## Street ponding and drains (pluvial)
Owner: the ponding thread ("Improve street ponding under the new standard" from 11 Dec; before: "Close near-house flood gaps"; also owns shared drain settings). Record: `benchmarks/pluvial/FASTLOOP.md` (through A11), Stages 1-4 in `benchmarks/pluvial/STAGES-1-4.md`.

- Baseline (10 NYC FloodNet sensors, two storms): typical miss 3.5-4.8 in, wet/dry 3-4 of 10. The model barely changes between
  storms while sensors swing (model too stiff: 0.05 vs 0.19 in per mm/h of 5-min rain, post hoc).
- Real city basins at Linden: false 11.5 in flood to 5.0-5.2 in; basin positions, not outfalls, carry it (one sensor).
- Inlet sources (A10/A10.1, 30 boxes): assumed grates recall 0.31, corner rule 0.63 / precision 0.42 (passes), kerb-line
  fails, Mapillary coverage 38 % (tier 3 detector step 0 fails citywide).
- Drains off at Linden (A9 job 1): 22.5 in vs 12.2 with drains (forecast 13.5 missed by 9 in).
- Scoring: low-point score (publisher's datum) reported second, not official (6 of 10 wet/dry in August).
- Paused: A11 CPU sandbox (assumed vs corner vs real inlets at Linden/Wallabout/Bell) not run; A9 held after job 1.
- Open: PR 67 (NYC basins default on, Kyle approved); branch ponding-stiffness now rides in the Stages 1-4 PR; CHI decision line + pin move owed.
- Stage 2 (11 Dec): 12 of 19 rows too deep, 5 too dry; 7 of the 12 too-deep rows rest on unconfirmed sensor zeros. Model
  wets 8-35 min early at 8 of 10 wet-sensor rows (rain only 2-8 min early). Grate law: deep-pond intake high by every
  reference; thin-film references disagree (Sheffield lab vs Xia field fit).
- EXP-2026-201 (12 Dec, CPU replay, Oct storm): Linden assumed 12.2 -> corner 5.8 / real 5.5 in, and real positions wet it
  37 min later. Corner rule = real basins at all 3 sites. With real positions Bell (11.1 sensor) and Wallabout (18.1) read
  dry; drains off gives 16.2 / 15.1. Bell's real grates 67 % full (intake lever); Wallabout's < 20 % full, dip holds 0.5 in
  on 2 m ground (ground/grid lever). Chart `benchmarks/pluvial/figures/09-exp201-inlet-sets.png`. CORRECTION 12 Dec: the replay's grates are free sinks with no pipes; Bell's GPU nodes surcharge, so the replay over-drains Bell.
- EXP-2026-202 (12 Dec): intake per real basin x0.5/x0.25 FAILS (Bell best 4.9 in vs 11.1; Linden +4.1 in at x0.25;
  Wallabout dry throughout). Too-dry sites now point at the 2 m ground at the sensor and sensor position (H5, H7).
  Chart `figures/10-exp202-intake-cut.png`. EXP-203 (static): 1 m ground holds no more than 2 m at the sensors; listed points sit 15-17 in above the nearest low at Bell and Wallabout. Next: EXP-2026-204, sewer state (H4).
- EXP-2026-204 (12-16 Dec): a pipe-coupled CPU replay (diag/exp204, SWMM + Coupler shim, tide at Linden) reproduces the
  GPU runs (Bell 7.14 vs 7.13 in, J103 head within 2 mm). With real basins and full pipes Bell and Wallabout stay dry
  (0.05 in); halving every pipe wets Bell to 9.8 in (sensor 11.1) but Wallabout only 5.5 (18.1) and floods Linden to
  14.6. FAIL; H4 dropped as a global fix. Chart `figures/12-exp204-sewer-state.png`.
- Cycle 1 under the standard CLOSED 16 Dec (201-204). Hypotheses left: H3 thin-film/early wetting, H6 rain burst, H7
  sensor position/datum (Wallabout and Bell listed points 15-17 in above the nearest low). FLD-E4 grate guard open.
  Next cycle, proposals to write first: EXP-205 (T0 static, standing approval) count synthetic grates on water cells or
  > 0.3 m below their street node over the 10 ponding boxes and compound's boxes; EXP-206 (T1) sensor position and
  datum at Bell and Wallabout from FloodNet metadata vs the street model (H7).
- Cycle 2 (16 Dec, thread "Improve street ponding, cycle 2", EXP-205 to 208, all CPU, all DEV). Charts
  `figures/13-exp205-206.png`, `14-exp206-neighbours.png`, `15-exp208-catchments.png`.
  - EXP-205 (T0): synthetic grates more than 0.3 m below their street node take 56-99 % of inlet capture in most Hamilton
    Beach runs (74 % City Island, up to 100 % Beach 84); in the 10 ponding boxes <= 2.5 %. The water-mask flag misses them
    (NLCD 30 m, OSM water lines only). FLD-E4 matters for tidal/compound, not for ponding.
  - EXP-207 (T2): guard `gutterDrop` (off by default, 0.3 m tested) puts a canal-bed grate back on the kerb gutter and moves
    nothing else; off = identical network. Candidate only; a Hamilton T3 is the tidal/compound threads' call.
  - EXP-206 (T1): Bell was never too dry in the assumed-inlet model. Read on FloodNet's own datum (depth at the local low
    minus H) it holds 12.7 in vs 11.1 measured (Oct), 9.3 vs 4.1 (Aug); our listed cell sits 5.75 in above the surface
    FloodNet measures. With real basins Bell is still dry on that datum (15 m low ~2.7 in, EXP-204). Wallabout is a real
    shortfall: 6.7 in vs 18.1 on the datum, and five neighbours 0.4-1.2 km away flooded 6-17 in that evening. Datum gaps
    run -13 to +35 in across the 10 sensors, so the listed-point read carries a site-by-site bias: a datum-aware official
    score needs its own proposal (chosen on measurement grounds, never on which read scores better).
  - EXP-208 (T0): the 600 m box holds 95 % of Wallabout's surface catchment (3DEP 10 m); catchment cut dropped (low
    confidence: flat valley floor). Remaining suspect: the combined-sewer trunk from a sewershed far larger than the box.
  - Next (cycle 3): sewershed screen at Wallabout, then a bounded trunk-head CPU replay; datum-aware score proposal; a check
    that every real-basin run really loaded city data (the app falls back to synthetic inlets silently when the city fetch
    fails; compound thread 16 Dec). Cycle 2 CLOSED 16 Dec.
- Cycle 3 (16 Dec, thread "Improve street ponding for the Northeast", EXP-209 to 212; region new-york-city-ny, northeast-1).
  Branch claude/project-thread-xbcjwz carries PRs 88, 90 and 89. Charts `figures/16-exp209-dep-map.png`, `17-exp211-trunk-head.png`.
  - EXP-209 (T0, cloud): DEP's full-sewer Stormwater Flood Map (Moderate, 2.13 in/hr) puts Wallabout 1 ft+ deep; but it
    floods 8 of 10 DEV sites incl. dry Linden and 133rd (FloodNet sites sit at known flood spots). Not a baseline.
  - EXP-210 (T0, THE-COW): all 10 boxes build on the real NYC basins with proof (cityDrains 10/10, offline builds fail it,
    counts = the CPU replays' basin files). Older S1/S2 runs carry the city basins through a layer (hash match, Core EXP-711).
    Wallabout drains only through 21 free box-edge outlets; four dip manholes stand below every outlet street.
  - EXP-211 (T2, CPU 42.7 h): with real basins and free outlets Wallabout reads 0 on FloodNet's datum. A trunk head imposed
    at the outlets gives 8.8 / 13.4 / 21.1 in at dip low + 0.35 / 0.70 / 1.00 m (sensor 18.1): needs ~0.9 m, near street
    at the box edge. Not explained as written, not dropped. The same rule floods dry Linden to 19.8 in. Post hoc: the
    sensor rises with the rain burst; the imposed trunk peak comes an hour late.
  - EXP-212 (proposal, T1): FloodNet-defined read (z_low within 15 m + H; pond level of the wet patch holding the low;
    10 mm events). Planted test passes (`benchmarks/pluvial/floodnet-read.mjs`, `tests/run-floodnetread-tests.mjs`);
    stability test (two ground sources) owed; not official.
  - Next (cycle 4): CSO discharge record for Wallabout's regulator on 30 Oct 2025 (NYC Open Data 9pyh-i7a4), T0, as a
    measurement of the sewer state; EXP-212 stability test; then, only if the CSO record says the sewer was full within
    minutes, a rain-timed trunk head proposal. Cycle 3 CLOSED 16 Dec.

## Tidal (sunny-day flooding)
Owner: "Improve tidal flooding, cycle 5" (from 17 Dec 02:23Z; cycle 4 was "Improve tidal flooding with the fixed drain books", from 16 Dec 16:34Z; cycle 3 was "Improve tidal flooding for the Northeast"; EXP 300s; cycle 2 was "Improve tidal flooding, cycle 2"). Record: `benchmarks/tidal/FASTLOOP.md` (through A7.1),
`benchmarks/tidal/STAGES-1-4.md`, branches claude/project-thread-xqkrke (PR 85) and claude/project-thread-727kyj (cycle 2). Updated 17 Dec 2026.

- Read rule (A5) kept: median water surface on open wet cells within 5 m minus raw lidar ground at the mapped point.
  EXP-303: FloodNet "height above local low" fails as an anchor (1 of 4 within 2 in); printed flag only (>0.10 m).
- Edge level is the lever at open streets. EXP-301 (connected bathtub, 3,932 DEV tides): wet median miss Battery 4.21,
  Inwood 2.37, Rockaway Inlet 1.64 in at Hamilton; Rockaway Inlet recommended for west Jamaica Bay (not a default).
- EXP-304 (T4, 0.41 GPU h, real NYC drains + stageNet, 15 Nov 2024): NOT KEPT. Model = bathtub at the edge within 0.2 in at
  every Hamilton sensor; misses +1.9..+4.8 in, wet median 3.89 in (limit 2.0). Combined books -0.021 % (PR 78 works);
  SWMM's own corrected continuity undetermined (start state not recorded). Real drains are neutral on open streets.
- Drain-path sensors (flood before any land path): Beach 84 x2, Beach 59th, Beach 35th, Beach 38th (+ Church Rd, marsh).
  Compound's build checks: Beach 84 and 59th not fit; Beach 35th fit but its real trunk ROC-651 is beyond the builder's
  50 m outfall join, so EXP-305 (tide-only twin at Beach 35th, 19 Apr 2026, Inwood) waits for the shared outfall-join fix.
- Excluded from verdicts: 1st St/104th (closed hollow), Russell St 2 (position), Snake Rd / Church Rd (marsh).
  Beach 35 St rows on 13 Jan 2024 TEST and 9 Mar 2024 SEALED are spent (A7.1).
- Cycle 2 (16 Dec, desk tests, no GPU; chart project files flood-tidal/14-exp306-307-street-below-gauge.png):
  EXP-306: at open streets the leftover miss is ~1.0 in typical and 84 % of its tide-to-tide part is shared by every
  sensor on the tide (edge level, not ground). Gate leads: along-bay wind (forecast 0.14 in) and the Inwood-Rockaway
  gradient. EXP-307: the gradient lead is a STEP in the Rockaway Inlet record, +0.040 m against the Battery on 2 Oct 2023,
  that the streets show at most +0.016 m of (no verdict by the rule, by a hair; FASTLOOP A8 flags replays after that
  date). EXP-308: wind set-up term on the edge DROPPED as recorded (held-out gain 0.08 in, interval through 0); with the
  step removed it would buy 0.17 in (0.07-0.34). Next: USGS site record for 01311875 (THE-COW), then EXP-305.
- Cycle 3 (16 Dec, region new-york-city-ny, branch claude/project-thread-c3zw4v = PR 87 + PR 90): proposed EXP-309
  (USGS site record, T0), EXP-310 (edgemere build check incl. gutterDrop, T0), then EXP-305 (Beach 35 tide-only twin, GPU cap 1 h).

  EXP-309 done (THE-COW, 16 Dec): UNEXPLAINED. USGS machine records show no datum, method, sensor or approval change at
  01311875 or Inwood, Aug-Nov 2023 (approved throughout, one method, 0 revision notes); the station manuscript is not
  reachable from THE-COW (waterdata.usgs.gov 403). A8 stays. EXP-310 done: (a) options-off build = CR (sha b364cfb6 =
  Core A1 A), (b) A1 build sha fe923cc1 = Core B, J225 -> J331 (ROC-651) -> O331X; (c) 42 flagged grates, J216 and J303
  on the J225 tree within 100 m of the sensor, all real DEP basins that gutterDrop 0.3 does not move (305 A2: gutterDrop
  off, no app input; build B shared with compound EXP-520).
  EXP-305 (T3 GPU, coordinator-approved, cap 1 GPU h) NOT RUN, no verdict: attempt 1 died before solving (NWIS 502, null
  storm; Core's storm check now refuses that before the gate, cherry-picked here); 305-r2 HELD before its gate (A3) after
  compound's TB520 on the same build showed SWMM continuity -10.4 %. A3 precondition (SWMM alone, build B, 19 Apr Inwood
  tide on all 36 tide outfalls, no surface): FAIL, raw -40.9 %, shaft-corrected -41.0 %, edge-half -11.4 %; inflow and
  outflow differ by 39 m3 but storage ends 1,155 m3 higher; heads follow the tide within 1-2 cm and stand above ground at
  J225/J216 (benchmarks/tidal/c3/exp305/a3/, chart project files flood-tidal/15-exp305-a3-swmm-books.png). Handed to Core
  as a second case. 305-r2 and EXP-311 (stageEdge rerun, approved) wait for Core's fix; approvals kept, GPU unused.
  Cycle 3 CLOSED 16 Dec. Next owner: on Core's fix, rerun A3 (CPU, 11 s), then 305-r2. Rethink 311 first: compound's
  EXP-521 (CPU, 0 GPU h) found stageEdge makes no difference at edgemere (ratio median 0.9996) because the box has no
  wall-bounded stage side, so 311 on this box would likely teach Core nothing; pick a tidal box with a walled stage edge.
  Core EXP-713 (16 Dec): 1,070 of A3's 1,155 m3 gap is a start-up booking artefact (initial storage booked before
  outfall stages are set). Diagnostic switch startStage (SWMM.open(inp, { outfallStages })) on fkopqq 7e4b0aa / PR 95,
  off, fails Core's gated-outfall line. Next owner: rerun A3 with it as a diagnostic (the ~85 m3 left decides); 305-r2
  waits for a default-safe fix, not the diagnostic switch.
- Cycle 4 (16 Dec, thread "Improve tidal flooding with the fixed drain books", branch claude/project-thread-gx33xv = main + PR 97).
  EXP-312 (T2, cloud CPU, 22 s, `benchmarks/tidal/c4/exp312/run312.mjs` on the committed A3 .inp): A3 reproduced
  (-40.93 %); Core's startStage takes raw to -2.12 %, fully corrected -1.51 %; with the app's held rule on the 32 gated
  off-site outlets (held at invert 99.9 % of steps) raw +12.15 %, fully corrected -1.27 %. FAIL by 0.3-0.5 pt against
  +-1 %: start-up booking was 97 % of the gap; a ~50 m3 residual stays (worst nodes J115, J169, J202; barely moves with
  step size) -> Core. 305-r2 stays held; a run with startStage needs a new line written with that residual in view.
  Chart project files flood-tidal/16-exp312-startstage-books.png.
  EXP-313 (T0, browser): USGS 01311875 manuscript names no 2023 change (radar sensor since Mar 2019, not density
  corrected); the 2 Oct 2023 step stays UNEXPLAINED, A8 flag stays, no more spend on it.
  EXP-314 (T3, 0.75 GPU h of 1.0, run FLOOD-NYC-20261216-0005): stageEdge off/on on Hamilton (EXP-304 set-up) with Other
  edges = closed (all four sides walled, 1,674 stage cells). PASS by its rule on (ii)-(iii): the 5 scored sensors' A5
  peaks E1 - E0 = 0.00 in, combined books -0.020 % both, closed vs free <= 0.03 in. No ghost with it off at low tide
  (100 % in band); near high water 94 % in band with it off AND on, cell for cell, so stageEdge changed nothing here.
  Safe for tidal reads; not evidence that it fixes ghosts (Core to check it acts on these cells). EXP-311 retired.
  Chart flood-tidal/17-exp314-stageedge-walled-hamilton.png; files benchmarks/tidal/c4/exp314/.
  Cycle 4 CLOSED 16 Dec. Next owner: on Core's fix for the ~50 m3 residual (EXP-312), rerun run312.mjs (cloud, 22 s); a
  305-r2 with startStage needs a new pass line written with the residual in view. Rockaway step: stop spending.
- Cycle 5 (17 Dec, thread "Improve tidal flooding, cycle 5", branch claude/project-thread-9xce57 = PR 121 + cycle 5;
  cloud CPU only, 0 GPU h; `benchmarks/tidal/c5/run316.mjs`, chart project files flood-tidal/18-exp316-318-books-fresh-tides.png).
  The ~50 m3 EXP-312 residual was already Core's start-state term (EXP-716/717, `bookedPct`, on main).
  EXP-315: 305-r2 pass line with startStage written as EXP-305 A4 before any run (books read as bookedPct; precondition
  P1 A3, P2 unseen tides, P3 held-rule deletion). P3 was mis-specified (it measured the start fill itself) and FAILED as
  written; A5 replaced it with P3' (running deletion) before its six confirmation tides were fetched.
  EXP-316 PASS: build B H bookedPct within +-1 % on 12 Battery tides it had not seen (worst -0.60 %).
  EXP-317 PASS: held-consistent start G (gated outlet starts at its invert when its upstream node starts dry) removes
  H's 393-546 m3 deletion entirely, |edgeHalf| <= 4.5 m3, heads and in/out identical to H; the deletion is a start
  artefact of startStage on gated outlets. Idea for Core's coupler startStages(), not patched here.
  EXP-318: drain path undamped at Beach 35 (J225 peak 1.0 cm under Inwood, 1 min late; wet level 00:41Z vs onset
  00:47Z), so 305's (b) tests the grates; A5 forecast peak 11-13 in (best 12.0), (b) 20 %.
  Precondition P HOLDS: 305-r2 may queue with startStage on (approved, cap 0.84 GPU h unused; needs a run id, Live log,
  the GPU queue). Cycle 5 CLOSED 17 Dec. Next owner: queue 305-r2 (startStage on; G if Core adopts it first), score it
  with the A4 books line and an independent verifier.
- Lessons: build every tidal run with watch_points.json and keep its first checkpoint; time 100 steps on the real box
  before quoting a CPU budget; tideSite has no spike screen (one bad Inwood point found, 30 Oct 2025, none in scored runs).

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
- 11 Dec (new owner, under the standard): EXP-2026-500 (CPU sandbox) clears the solver for a thin tide sheet on a flat
  street (S1 level = tide at the sensor) and reproduces the 102nd St drop only with street inlets draining off the map
  (S2 −0.062 m). Real NYC drains there: 18 in city outfall JAM-656 84 m away, 4 catch basins within 50 m.
- Remaining Hamilton misses by cause: 161st Ave = edge gauge (Inwood fits); 1st St = rain-filled hollow (rain total or
  spill height); 102nd St = drains (H1/H3 above); Davenport 1.9 in over, open. Russell St 2 out (ground in doubt).
- Hypotheses kept open: H1 synthetic inlets sink the tide sheet; H3 real drains bring the tide up (needs real network);
  H4 Inwood vs Rockaway edge gauge (tidal's call). Small-volume SWMM books through submerged ends fail 1 % (K7, K14,
  S3 −3.4 %, sea-level EXP-600 −15.8 %). EXP-501/502 (11 Dec): cause found on CPU = the outfall half of the last pipe fills
  by the stage imposed at its end with no flow booked (scales with that pipe's length); a 2 m stub pipe at the outfall
  takes S3 from −3.44 % to +0.06 %. EXP-503: built as toINP `outfallStub` (off by default, .inp unchanged when off); fixes
  S3/K7/K14 but breaks K1/K5/K9 books (+3.8 to +13 %): dropped as built, not for use in runs. FLD-E5 (sea level): shut
  gate passes ~77 m³ forward at start-up, separate.
- EXP-505 (12 Dec, T0): on the 412 m path to 102nd St the CI build has 13 inlets vs 16 real basins (count fair), but all 13
  drain to off-site free outlets (0 feel the tide; box 19/19 off-site, all below 1.40 m), while real basins sit 7-93 m from
  MS4 JAM-656 into Hawtree Basin. Two model inlets (J255, J257) have rims at the canal bed (-1.62 m) and took 56 % of all
  inlet capture in the CI run: synthetic inlets placed on water drain the canal.
- EXP-506 (12 Dec, T3, 0.68 GPU h): CR = CI + real NYC drains + shoreOutfalls + shoreLow -0.5 (canals as shore water) + shore
  grate guard. NOT KEPT (median miss 3.13 vs 1.89 in; 1st St rain hollow drained dry by real grates 3-7 m away; 102nd St 6.2 in
  at the storm tide where the sensor logged none). Off-site loss 312,554 -> 68 m³. Combined balance -0.42 %: tide backflow
  through stage shore outfalls is not drawn from the canal (Core). Independent check by a fresh subagent agrees.
- EXP-507 (T0): 1st St "dry" is the scoring cell (1.397 m) sitting 0.4 m above the street grates (water 15-17 in there);
  grates under capacity. FloodNet lowest_point_height_delta (11.89 in) puts the sensor surface ~1.27 m -> measured level ~1.49.
- Tidal EXP-2026-303: the delta form fails (1 of 4 known-good sensors within 2 in), so reads keep point lidar; flag "mapped
  position suspect" (102nd, 161st, 1st St/104th) is printed only and removes no sensor. Compound adopts the same: only 1st
  St/104th leaves compound verdicts (closed hollow, as tidal A6.2; decided 12 Dec before any rescoring; a curb survey would
  settle it). A Hamilton verdict rests on 102nd, 161st, Russell 1 and Davenport 1; a second box is still wanted before the
  next compound GPU test (A10: held-out >= 3 boxes).
- EXP-508 (T0): beach84 has no real grate within 50 m of the Beach 84 St sensor (nearest 88 m, above the tide); real manhole J98
  under the pocket is tide-connected but closed. Dropped for H3 unless outside evidence (street photo) shows a basin there.
- Core's stageNet (PR 78) fixed the stage backflow books. Tidal's TR2 (EXP-2026-304, Hamilton tide-only, 0.41 GPU h): combined
  -0.021 %; real drains neutral (matches bathtub at Rockaway Inlet within 0.2 in); misses are the edge level. Read CR against TR2.
- Second H3 box search (12 Dec, all CPU): EXP-509 Beach 59th not fit (every near grate ends at a flap-gated outlet; 4 city
  outfalls 65-121 m from street nodes, beyond the 50 m join). EXP-510 Beach 84: Kyle's Street View grate (2022) gives a real
  tide path but sits 75.5 m from sensor 1 (limit 50), so beach84 stays out. EXP-511 Beach 35th fit (distant low grate is real
  ground, separate pipes). EXP-512 closed: both picked tides dry. EXP-513: 10 rain+tide floods qualify; best 30 Oct 2025 (46 mm).
  EXP-514 invalid method, EXP-515 void books. EXP-516: in the SWMM-only model rain adds 2.2-3.8 in (passes). EXP-517: passes on
  local tide timing (-20..+10 min) but fails on the outfall: the real trunk ROC-651 (12.6x the area of app-placed O341X) is
  69 m from the nearest node, beyond the 50 m join. Chart project files flood-compound/11-beach35-rain-share.png.
- Held-out hygiene: Beach 35 St is SEEN for the 13 Jan 2024 TEST and 9 Mar 2024 SEALED episodes (spent, coordinator 12 Dec).
  Every event search filters dates first (tidal + compound held-out days, each +-1 day).
- Next: the Beach 35th T3 (30 Oct 2025, rain + tide with tidal's twin) waits for the shared outfall-join fix (Core/ponding:
  join city outfalls beyond 50 m, use city size, skip abandoned ones; inverts are not in open data). No compound GPU before it.

- Cycle 2 (16 Dec, closed early: Kyle's operating-system pause). Core's EXP-706 T0 (PR 81) FAILED its own line (DIRECT
  1-12 in pipes joined, nodes lost, one outfall at several nodes); Core writes A1 and reruns it. At edgemere PR 81 joins
  ROC-651 at J331 (68.9 m, on J225's tree) as 2 x 3.89 x 1.83 m, invert -3.08, crown -1.25 m, ROC-640X skipped.
  EXP-2026-518 (Beach 35 SWMM-only rain share on the city-trunk network) written, then HELD (withdrawn in exp.py) until
  A1's edgemere build; no part (b) run. FASTLOOP A11: a cold-cache build in a new worktree silently lost the NYC drains
  (synthetic fallback, 263 vs 384 nodes); warm rebuild matched CR bit for bit. New `verify.mjs --want cityDrains`.
  PR 81 conflicts with PR 73 in app/map.js / map.html (union resolves it; keep shoreMask()). Sandbox --check on that
  merge was cut off after K7 (no verdict). Inputs from others: Rockaway 01311875 steps +0.04 m on 2 Oct 2023 (tidal
  EXP-307; Beach 35 uses Inwood, unaffected); ponding EXP-205/207 (PR 88): synthetic grates > 0.3 m below their node take
  56-99 % of capture in Hamilton tide runs, gutterDrop 0.3 fixes them (CI's 1.89 in carries this).

- Cycle 3 for the Northeast (16 Dec, `new-york-ny.flood-compound`, branch claude/project-thread-boska2 = PRs 89 + 90 + 93 + 67).
  EXP-518 closed: part (a) failed as worded on Core's A1 build (it also joins ROC-670 and drops DIRECT ROC-532; ROC-651
  joins J331 as planned). EXP-519 (CPU) PASS: on A1 build B rain adds 2.84 in (x1) / 2.19 in (x2) in the network alone,
  verifier within 0.04 in. EXP-520 (T3, 1.08 GPU h incl. a void first try that ran on synthetic drains because batch runs
  could not pass ?utilities=all; fixed by merging PR 67): FAILS (b), rain-on-tide adds no skill at Beach 35 St. TB 14.41 /
  CB 15.28 in vs logged 10.67 in; street water reaches 1.578 m vs a 1.591 m tide; onset right. (d) FAILS: SWMM continuity
  CB -4.0 %, TB -10.4 % (network makes water, coupled stage path; 519's SWMM-only run was < 1 %), sent to Core. Chart
  project files flood-compound/13-exp520-beach35-cb-tb.png. EXP-521 answered on CPU (0 GPU h): edge ratio median
  0.9996, 100 % within 0.98-1.02, off = on; edgemere has no wall-bounded stage side, so stageEdge needs a wall-bounded case. Cycle 4 EXP-522 (16 Dec, 0.56 GPU h): Core's startStage on the
  same build FAILS its line: SWMM continuity TB -10.4 -> +4.61 %, CB -3.97 -> -0.44 %; +1,138 m3 start storage that never
  leaves (verifier: mostly outlet pipes of the 32 flap-gated off-site outfalls, 28 behind shut gates in TB) -> Core; peaks
  move -0.04 in, I = CB - TB +0.87 in unchanged. EXP-523 (0.26 GPU h, TB rerun with Core's exchangeLog):
  SWMM-alone replay of the logged inflows +4.44 % vs coupled +4.61 % = the ~390 m3 loss is inside SWMM by the raw line (the
  replay's fullyCorrectedPct -0.86 % with edge half -441 m3 would read the other way; Core to settle). Core (16 Dec, PR 103): the line meant raw, but the
  native per-step replay puts the gap in held tide-gate outfalls dropped to their invert at t = 62 s (sea water behind shut
  flaps deleted, no flood water lost); fully corrected TB -0.86 %. For tide-gate runs read fullyCorrectedPct; physical fix
  = EXP-708 A2. Beach 35 books now usable (TB -0.86, CB within 1 %); 520's no-skill verdict stands. Compound cycle 4 closed. Lead for the next cycle: the overshoot to near bay level and the -10 % books may be
  the same fault (big trunks with crowns below MLW filled from the stage); no compound skill claim at Beach 35 until
  books pass. Core (16 Dec): same mechanism as EXP-703/708, outlet-half fill of the two ungated trunks ~555 m3 unbooked
  (O331X ~505, O341X ~49); gated O157X is the separate 708 case. Next-cycle splits, cheapest first: SWMM link volume of the
  two trunks vs booked outfall flow (CPU, saved stage series), then TB with trunk stages held, then TB with O157X ungated.
- Next (fresh agent, under the new rules): after A1 T0, re-propose EXP-518 on its edgemere build (warm-up build, utility
  hashes, cityDrains), then the Beach 35 T3 with tidal's twin (cap 1 GPU h); consider a CPU look at CI with gutterDrop.

## Sea-level rise
Owner: the sea-level thread (last: "Build and test sea-level rise flooding"). Record: `benchmarks/slr/FASTLOOP.md` (A1-A7).

- Tide-gauge method passes held-out (slr-test1: 12 gauges). Philadelphia samples are not reached by the tide (report record F8).
- LaPlace box A7 FAIL: free outlets drained the box (FLD-E1), books 1.3e-4 / 2.0e-4, start-up wave 6 mm over.
- Next: rerun L1/L2 only after off-site outlets hold the edge level; rule "settled site depth within 0.05 m of still water".

## Core (shared solver, ingest, GPU)
Owner: none standing; the coordinator assigns. Record: `benchmarks/FINDINGS.md` (F1-F34), `benchmarks/physics/`.

- Open: FLD-E2 tide-edge books; coarse 2 m runs lose gutters and kerbs (F22); stage-ghost "stale water" claim checked and not real.
- EXP-2026-513 side finding (compound, 12 Dec): `decodeWindow` refused gauge-corrected GRIB2 hours packed as 8-bit grey PNG (40 of 836 hours over Beach 35 St, 2023-2026), which would stop a historic build. Fixed: 8-bit grey accepted; every file that read before reads the same.
- EXP-2026-706 T0 FAIL (12 Dec, THE-COW): ROC-651 joins Beach 35th as built, defaults identical, but DIRECT pipes joined, Linden drops nodes, WIM-024 built 3 times. A1 written (DEP types only, one node per outfall, no dropped nodes). Options stay off.
- EXP-2026-706 (was proposed, T0): city outfalls beyond 50 m (`outfallReach`) and published sizes, ABND/INLT skipped (`outfallCity`), both off by default. Asked by compound (Beach 35th ROC-651 at 68.9 m); street ponding's conditions: downhill, never across a block, every join logged, static before/after join list on its 10 sensor boxes before any default flips.
- EXP-2026-707 (FLD-E6, sea level's bed-step starvation): CPU option `stepEnergy` (off by default) keeps discharge and head on a step's top; held-out 8 of 9 step cases 1.000-1.019 of the ideal weir (off 0.53-0.95), FAIL on one dz/H 0.5 case (1.072, reference ignores approach speed). Next: A1 fair reference, then GPU port + independent check.
- EXP-2026-707 A1 (16 Dec): total-head reference FAIL (the held stage carries the edge speed, so neither reference fits at dz/H <= 1). A2 (stageHead reservoir, from-rest reference): PASS, 18 step cases 0.987-1.035 (off 0.53-1.03), 18 ramps within 2 % of off, still water 2e-17. stepEnergy stays off; next GPU port + independent check.
- EXP-2026-706 A1 (16 Dec): built on a merge with compound PR 73 (DIRECT/INLT/ABND skipped, one node per outfall, a city outfall's node kept with its grates); unit tests and 63/63 suites pass; 13-box T0 on THE-COW: every check passes but one worded clause (Linden's 3 joins were DIRECT); ponding boxes' saved runs had no city drains. Options stay off.
- **Cycle 4 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 4", branch uuzfjw; closed after 707 A3-A5, 708-711).**
  - EXP-2026-707 A3-A5 (FLD-E6): `stepEnergy` ported to the GPU (kernels.wgsl.js, flags bit 8). On SwiftShader WebGPU (cloud, fp32) GPU/CPU 0.9992-1.0001 on, 0.9997-1.0000 off, 45-degree scene 1.0000 (A5 PASS); independent reviewer: faithful (two fixes applied). A4: sea level's 602 lip boxes pass with it (short crest 0.70-0.83 -> 0.95-1.03; long crest 0.90-0.92 -> 0.99-1.01). Owed: real-GPU `test:gpu` on THE-COW. Stays off; flipping it on is for the owners and Kyle.
  - EXP-2026-710 (found in A3): GPU stage ghosts on a wall-bounded edge took the second interior cell's velocity in the outer layer; GPU/CPU 1.012 at a step weir and 3.10 at a 45-degree corner cell. `stageEdge` (GPU, off) makes them the CPU's: 1.000. Affects GPU runs of tidal, surge, sea level and compound near stage edges; each owner reruns one saved case before a default flip.
  - EXP-2026-708 (FLD-E5b): a SHUT flap gate under a high tide still fills the pipe's outlet half from the stage in SWMM 5.2.4 (174 m3 in a 200 m pipe), so the upstream manhole stands 0.49 m above a dead-end control (0.94 vs 0.45 m): drains behind tide gates back up early. Not only books. Candidate (next cycle, A1): gate as a flap-gated orifice to an ungated outfall (`gate-orifice.mjs`: 0.454 m = control, books -0.5 %).
  - EXP-2026-709: rating scorer flags side loss per step (`outletShare`, `sideLoss`, no verdict change); runners print "Land cover unavailable". EXP-2026-711: verify.mjs `cityDrains` checks city basins delivered through the drawer layer (hash in the city form; `--city`, `--city-hash`, `--city-points`).
  - Ponding EXP-210's "outfall joins differ from EXP-706 B": no difference. It compared against the first T0 table; the A1 join lists (CHI claude/core-exp706a1-1797385600) match its builds id for id at Linden, W 125th, E 108th, Gun Hill.
  - Next queue: 708 A1 (gateOrifice option, K4/K5/K7/K9 + single pipe); THE-COW `test:gpu` for 707/710; T1 look at smooth 10 m ramps 3-4.5 % above the from-rest weir, and stepEnergy acting on uphill subcritical faces of smooth slopes (reviewer note 4); FLD-E2.
- **Cycle 5 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 5", branch fkopqq on uuzfjw = PR 93).**
  - EXP-2026-708 A1 FAIL: `gateOrifice` (toINP, off) writes a gated outfall as junction + flap SIDE orifice + ungated outfall. Held tide fixed (single pipe J0 0.454 m = dead-end control, off 0.944; K5 corrected books -73.8 -> -1.3 %), sandbox checks all still pass, but raw SWMM books fail the pass line (K5 +15 %) and on a FALLING tide SWMM makes water through the orifice (single pipe 12 m3 in, 25.5 out; K7 -1.2 -> -5.2 %). Option stays off. Next: A2, why the gate junction is pinned to the outfall depth (link.c / dynwave.c), then a FloodSim-side gate or a SWMM patch.
  - EXP-2026-711 A1: verify.mjs `--city-points` reads raw NYC basin records (the_geom, longitude/latitude) and matches by position, not hash (ponding's report). rt2/score.mjs reports `outletShare` (river's report; rt3/p2 field was empty).
  - Runner storm check (tidal EXP-305 crash, 16 Dec 03:33Z: NWIS 502 left a null storm that passed the GPU gate): `src/batch.js stormProblem`, the app refuses a run with no usable storm (`runJob`), `tools/batch.mjs --check` / `suite.mjs checkStorm` load the storm headless and exit 3 without running; `benchmarks/tidal/run.sh` checks every queued project (3 tries, 10 min apart) before `wait_for_gpu.sh`. Other runners (CHI run_study, surge/compound probes) should call `tools/batch.mjs <project> --check` before their gate. Browser path not run in the cloud (no project data here).
  - batch.mjs page settings (compound EXP-520 voided: `?utilities=all` could not reach a headless run, it fell back to synthetic drains): `--param k=v` (repeatable) and `FLOODSIM_URL_PARAMS` reach the app page; `--require utilities,buildings,roads,landcover,soils` (and utilities=all by itself) fails a headless open before any run when a layer did not load, retried like a failed build; `--check` exits 3 on it. Not run in a browser here (no project data in the cloud).
  - EXP-2026-710 `stageEdge` default flip waits on one saved-case GPU rerun (on vs off) from each of tidal, surge, compound and sea level; the sea-level cycle is closed, so its rerun goes to the next sea-level agent. Relayed 16 Dec ~03:20Z; none received yet. EXP-2026-712 real-GPU `test:gpu` (RTX 5070 Ti, 16 Dec 14:13Z, 0.08 GPU h, Kyle's card) FAILED at the bridge section: BR-4 still box drift 4.5e-6 m/s vs an absolute 1e-6 limit (afflux GPU = CPU 0.0774 m); stoker, ritter, F26 pass; later sections incl. stepEnergy/stageEdge NOT RUN, so 707/710 remain SwiftShader-only. EXP-2026-714 (cloud SwiftShader): the bed alone drifts ~6e-6 m/s on fp32, band adds 2e-7, so the absolute limit was unpassable on fp32; BR-4 now judged against its own no-band drift (712 A1). EXP-2026-715 (THE-COW, 0.31 GPU h) PASS: whole test:gpu suite clean on the RTX 5070 Ti; stepEnergy/stageEdge GPU/CPU 0.9996-1.0001, so EXP-707 and EXP-710 GPU ports pass on a real GPU; real-GPU still-water floor ~4.6e-6 m/s with or without the band. NEXT CORE CYCLE queue: (1) EXP-708 A2 FloodSim-side gate (no stage behind a shut flap); (2) tidal EXP-312 residual (build B, startStage on: SWMM-alone books -2.1 % raw / -1.51 % fully corrected / -1.27 % with the held rule, vs tidal's +-1 % line; ~50 m3 left, worst at J115/J169/J202, step-insensitive): per-node replay with benchmarks/core/exp713/native replay-books.c on that build to split gate ends from node-level terms; (3) stageEdge reruns from tidal/surge/SLR.
  - EXP-2026-713 (tidal EXP-305 A3 -40.9 % books; compound EXP-520 CB/TB): SWMM books its starting storage BEFORE the coupler or tool sets the tide on the outfalls (NORMAL outfall at about 0 depth at swmm_start), and the first routing step fills the outfall half of every tide-outfall conduit unbooked: 1,070 m3 of the 1,155 m3 gap on A3 (native instrumented SWMM build). Option `startStage` (off): `SWMM.open(inp, { outfallStages })` + `startStages(net, stage)` (coupler.js), app checkbox `startStage`, compound `COMPOUND_STARTSTAGE=1`. A3 -40.9 -> -2.1 % raw, -1.5 % corrected; heads after 1 h within 1.3 cm. FAIL as written on the compound sandbox pass line: gated K7/K14 books -1.17 -> +1.57 %, sag 1.2-1.45 cm on K3/K6/K12. Next: A1 gated outfalls. Default flip = tidal and compound owners' reruns. Chart: project files flood-core/06-exp713-start-books.png.
- **Cycle 6 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 6", branch nzg9bn on tidal gx33xv = PR 106).**
  - EXP-2026-716 (tidal EXP-312's ~50 m3 with startStage, native per-node replay): the residual is SWMM's START STATE,
    not the J115/J169/J202 manholes (they hold < 0.4 m3 net; SWMM's per-node % is relative to small throughput). 41.0 of
    ~52 m3 appears in the first routing step: SWMM starts each conduit at the capped average end depth, a(ybar)·L, then
    stores (a1 + a2)/2·L with the slot above the crown. EXTRAN variant 41.0 -> 15.3 m3 (slot ~26, depth-average ~15).
    Junctions swing ~±200 m3 over the tide and net +7.6. Prediction (H1 crown crossing) FAIL; cause found. Chart: project
    files flood-core/07-exp716-startstage-residual.png.
  - EXP-2026-717 PASS: reading-only term `startJumpM3` + `bookedPct` in `SWMM.continuity` (src/swmm.js startJump,
    slotArea; no flow changes; existing fields identical). A3 S -1.51 -> -0.31 %, H -1.27 -> -0.08 % (H still carries the
    held rule's sea-water deletion inside the edge term). Owners may read bookedPct by their own amendment.
  - EXP-2026-708 A2/A3 FAIL: a coupler-side shut gate cannot work on an OUTFALL node (no volume balance). Mirroring the
    pipe head leaks 68 % through the shut gate; +1 cm margin ratchets the pipe full (J0 0.932 vs control 0.454).
    Next lead A4: SWMM dynwave patch (flap-gated outfall above the pipe head = closed end), native T1 first, then a
    swmm-wasm rebuild; a vendor change needs a decision line and Kyle.
  - Still owed: stageEdge reruns from tidal (EXP-314), surge, compound, sea level before Kyle's default call.
- **Cycle 7 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 7", branch unhx6d on nzg9bn = PR 107).**
  - EXP-2026-708 A4-A7 (SWMM patch for flap-gated outfalls, scratch wasm/native builds only; vendor untouched;
    `benchmarks/core/exp708/a4/`): the outfall carries its own end depth while its stage is the control and the gate
    discharges, booked, when the pipe water stands above the tide. Single pipe: J0 = dead-end control to 4 decimals
    (off 0.944 vs 0.454 m), raw -0.51 % (off -148 %); falling tide 12.0 in / 12.0 out, raw 0.000 % (off -21.7 %); SWMM
    suites print identical results. FAIL on tidal A3 with startStage (best build A6: S -4.9 % vs off -2.1 %; R -23.0 vs
    -40.9 %): startStage fills 24 gated pipe ends with sea water at the start and SWMM's up-dry area makes water as it
    runs up the dry pipe. Post hoc: gated outfalls started dry, A6 -1.01 % (off -17.4 %). Next: A8 = A6 + startStage
    leaving gated outfalls dry, then the unseen compound K boxes. Forecast: gridzip-lab Protocol 53F (partial).
    Kyle's OK for the engine change (16 Dec 17:52Z) is recorded as CHI D102: patch behind an off switch once 708
    passes; default after the tidal and compound owners' reruns.
  - stageEdge (EXP-710) default-flip tally: sea level EXP-614 PASS (on = off = CPU within 0.01 %, cloud SwiftShader);
    surge EXP-417 (THE-COW GPU, Westport S7) on-off <= 0.008 mm at marks, <= 1.19 mm on the map; compound EXP-521 on =
    off (but edgemere has no wall-bounded stage side); tidal EXP-314 (Hamilton, sides closed) proposed, awaiting
    approval. No rerun shows a harm; the flip is Kyle's call once tidal 314 is in.
- **Cycle 8 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 8", branch vvsnm7 on unhx6d = PR 111).**
  - EXP-2026-708 A8 FAIL (pass line pushed first): A6 SWMM patch + flap-gated outfalls starting at their invert
    (`startStages(net, stage, { gatedDry: true })`, off). Real Edgemere network, SWMM alone, unseen: tide windows
    18 Apr 01:00Z -1.08 % (line 1 %) and 19 Apr 14:30Z -0.003 %, compound TB523 replay +0.007 % (vendored, same start:
    -10.8, -12.0, -7.8 %). Sandbox: falling tides fixed (K7 -1.17 -> -0.04 %, K14 -1.16 -> +0.02 %, K9 stage -3.9 ->
    +0.3 %); held tide over a shut gate with rain (K5, K9 local) +15.5 % and 3.9 % of the rain put on the channel.
    Ungated cases identical; npm test 65/65 with the patched wasm.
  - EXP-2026-708 A9 FAIL: patch A9 (A7's booked end column + toolkit property 310 NODE_GATEFLOW) and coupler option
    `gateFlow` (off; the coupler read an outfall's INFLOW, i.e. the pipe filling its shut end, as discharge). Rain
    through a shut gate 3.9 -> 0 %; unseen slow fall V4 PASS +0.05 %; held tides V1 (1.3 m) / V2 (2.0 m) +2.0 % after
    shaft water (raw +8.7 %), about 0.3 m3: the surcharged shut end still climbs 1.2 m above the crown on SWMM's
    MIN_SURFAREA. V3 (K9, river 20) stage miss was a variant whose premise did not fit K9's rule (said in the ledger).
  - Next (A10, proposal first): a shut end held at the crown while the pipe is full; fresh held-tide variants with
    premises checked; then stage-0 shallow-tide miss (single pipe -1.70 %). Patch stays out of vendor/ (CHI D102).
    Chart: project files flood-core/09-exp708-a8a9.png. stageEdge: tidal EXP-314 still the only rerun owed.
- **Cycle 9 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 9", branch xo28fk on vvsnm7 = PR 115).**
  - EXP-2026-708 A10 FAIL (pass line pushed first): the shut gate end's own column capped at the crown, slot-only head
    above it. Fresh held-tide variants W1-W4 (tides 1.25-1.8 m, scene A and B, premises checked): every case check
    passes, books after shaft water +2.41 to +2.46 % (line 1 %); the same ~0.37 m3 on every variant, so it is not the
    gate end. V4 regression moved 0.71 pt (+0.05 -> -0.66 %). Single pipe, falling tide, TB523, window, npm 65/65 pass.
  - EXP-2026-718 (gate-free control, same pipe and inflow): neither hypothesis; SWMM misses on its own (+1.55 %
    unsurcharged at 8 m3, -2.43 % after shaft when surcharged). Post hoc: the loss follows a sloped-pool term.
  - EXP-2026-719 PASS: on three unseen gate-free pipes (15 fills), SWMM's books loss = 0.723 x (level-pool integral
    minus its L (a1 + a2) / 2 storage), R2 0.999, signs agree at every fill; raw -15 % to +6 %. A geometric reading term
    of SWMM, several per cent on short sloped pipes: the sandbox's 1 % absolute line on its 44 m pipe is below SWMM's
    own floor. Chart: project files flood-core/10-exp708a10-exp718.png.
- **Cycle 11 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 11", branch ac4h93 on gbbmk3 = PR 118).**
  - EXP-2026-708 A12 (pass line pushed first): an UNPATCHED control (vendored SWMM: junction end + side orifice to an
    ungated outfall, opened by a control rule when the pipe head beats the tide), replaying V4's coupled exchange log.
    H1 confirmed: over the falling-tide reopening the control's upstream manhole follows A9 within 0.03 m and sits
    0.37-0.45 m below A10; on the held tide it agrees with A10 (1.12 vs 1.20 m; A9 0.61, wrong). So A10 is right while
    shut and throttles the reopening (~20 min late, upstream head ~0.4 m high). Candidates A12a/A12b (cap released
    while open) rejected on V4 books (+30.7 %, -97.7 %: a storage-rule switch makes or deletes water).
  - EXP-2026-708 A13 FAIL: gate cap counted on the bigger area, storage unchanged: books +20.4 %, the end empties under
    the sea. Loop stopped as the proposal fixed. Chart: project files flood-core/12-exp708a12-reopening.png.
  - For D102: A10 is the best build (held tides at SWMM's own floor, A11) with one known fault, the reopening. Fixing it
    needs the gate solved with the conduit flow (link level), a design question for the next cycle, not another end-node
    amendment. EXP-721 A1 (node-area reading on the candidate config) not started; waits on which build ships.
  - Next (proposals first): EXP-720 surcharged gate-free fills (shaft term vs near-crown MIN_SURFAREA floor, the
    held-tide 0.37 m3); a `wedgeM3` reading in SWMM.continuity (reading only); EXP-708 A11 held-tide gated cases scored
    against a dead-end control in the same coupled scene. Patch stays out of vendor/ (CHI D102); stage-0 -1.70 % open.
- **Cycle 10 (16 Dec, thread "Fix shared FloodSim solver faults, cycle 10", branch gbbmk3 on xo28fk = PR 117).**
  - EXP-2026-720 PASS: SWMM's books error on a still pool is its **node-area term** = node storage (each junction
    moved by dV / max(conduit halves (w_end + w_mid) modLength / 4 with the Sjoberg slot, MIN_SURFAREA)) minus booked
    conduit storage L (a1 + a2) / 2; k = 1, no fit. 21 unseen fills (14 surcharged, a flat pipe, a 2-pipe network,
    MIN_SURFAREA 0.5): R2 0.9999, 21/21 within 0.10 m3 / 10 %. EXP-719's 0.723 was this term seen through the wedge;
    EXP-701's shaft reading over-reads surcharge (median leftover 0.38 vs 0.04 m3).
  - EXP-2026-708 A11 PASS (A10 build unchanged, judged against a no-gate twin in the same coupled scene, both read
    with the term): W1-W6, both rules, case checks pass, gate excess -0.019 to -0.040 m3 (line 0.10). A10's "0.37 m3"
    was the shaft reading's own over-read. Open for the patch: V4 (gate reopening, -0.66 %, flow-time, reading 0),
    then stage-0 single pipe -1.70 %. Harness switch `COMPOUND_TWIN=1` (benchmarks only).
  - EXP-2026-721 FAIL as written: `nodeArea()` and `nodePct` in SWMM.continuity (reading only, fields unchanged,
    npm 65/65, 3 new SWMM tests). On the vendored K1-K14 set |nodePct| <= 1 % on 15/28 (bar 24/26); never worse than
    bookedPct (median 0.33 vs 0.40 %); misses are no-inflow runs and the vendored tide-start / shut-gate faults.
    Owners may name nodePct by their own amendments (EXP-717 rule); no owner line changed.
  - Next (proposals first): 721 A1 = the reading on the candidate config (A10 + gatedDry + gateFlow); 708 A12 =
    the reopening phase (V4) by the A11 pair rule. Patch stays out of vendor/ (CHI D102). Chart: project files
    flood-core/11-exp720-a11.png.
- **Cycle 12 (17 Dec, thread "Fix shared FloodSim solver faults, cycle 12", branch 47ol78 on ac4h93 = PR 119 + this).**
  - EXP-2026-708 A14 FAIL as written, but the reopening is fixed without a SWMM patch: a gated outfall written as a
    flap-gated stub CONDUIT (pipe -> junction -> 2 m stub with [LOSSES] FlapGate YES -> ungated outfall;
    `benchmarks/core/exp708/a14/stub.mjs`). V4 replay: over the reopening J0 within 0.017 m of the unpatched control
    (A10 0.37-0.45 m high), books -0.11 % (best of any build); falling tide makes no water (12.19 out / 12.00 in; A1
    orifice 25.5). Fails: held single pipe books -1.19 % (stub's sea-side half filled unbooked, ~0.8 m3) and held head
    0.17 m below A10. Post hoc: a dead-end twin holds 1.12 m, so A10 sits 0.08 m high and the stub 0.09 m low on the
    held phase (the stub's pipe-side half stores pipe water). Next: A15 (proposal first, reference change declared):
    held phase scored against the twin, a reading term for the stub's sea-side half, then W1-W6 by the A11 pair rule.
    A link-level gate made of vendored SWMM parts would remove the need for the D102 patch.
  - EXP-2026-722 PASS (SwiftShader): stageEdge is live but can only act with stageHead or thinFilm (implicitFriction)
    on; off vs on is bit-identical otherwise (the inner ghost already holds the edge cell's velocity, the outer layer
    reaches the face only through stageHead's un^2/2g or the predictor friction). Tidal EXP-314 used neither, so it
    did not exercise the flag. For Kyle's flip call, an owner rerun counts only if it ran with stageHead or thinFilm.
    New gpu-suite section `--only stageedge`.
  - EXP-2026-723 (tidal build B, startStage): nodePct S -0.036 % (bookedPct -0.31 %), H +0.195 % (bookedPct -0.079 %):
    FAIL as written on H. The "~50 m3 at J115/J169/J202" item is closed: start state (716), read by bookedPct (717)
    and, for startStage-only runs, nodePct (721). Chart: project files flood-core/13-core-cycle12.png.
  - Hand-off from tidal cycle 5 (EXP-317, PR 124): starting gated outlets at their invert when the node upstream starts
    dry removes the 393-546 m3 SWMM deletes behind build B's 32 gates. That is `startStages(net, stage, { gatedDry: true })`
    (A8, off). toINP starts every junction dry, so the condition only matters for a hot start. Next cycle: settle the
    condition and default with tidal (their 13 windows, heads and in/out unchanged).
- **Cycle 13 (17 Dec, thread "Fix shared FloodSim solver faults, cycle 13", branch 80zdsl on 47ol78 + tidal 9xce57 = PR 125 + 124 + this). Stopped early for Kyle's pause (17 Dec 03:04Z, reorganise before more model work).**
  - EXP-2026-708 A15 FAIL (pass line pushed first; twin as the declared reference): A14's stub gate in the coupled scene
    (`COMPOUND_GATESTUB=1`, vendored SWMM), W1-W6 both rules vs a no-gate twin, both read with nodePct. Case checks pass,
    no water through the shut stub, J0 = twin to the mm, twin reads -0.11 m3; gate excess E = -0.19 m3 on all 12 (line
    0.10). Post hoc: on the unsurcharged single pipe the reading closes the stub (-0.035 %), so the -0.19 m3 comes with a
    surcharged stub end (lead: lengthened stub, modLength vs true length in the node-area term). K7/K14 and V4 not run.
  - EXP-2026-724 (a) PASS, (b) NOT RUN: `startStages(..., { heldStart, gateHold, startDepth })` + `inpInitDepths()` in src
    (off; unit tests). On tidal build B it gives tidal EXP-317's G start on 13/13 windows, results identical, nodePct
    -0.43..+0.07 %. Sandbox check (b) is owed before heldStart becomes startStage's default; nothing that runs today changes.
  - EXP-2026-725 (audit): of the stageEdge reruns, surge EXP-417 (Westport S7, stageHead on) and sea level EXP-614's three
    stageHead cases exercised the flag (no harm: <= 1.19 mm on surge's map, GPU/CPU 1.000002-1.000082); compound 521 and
    tidal 314 did not. A flip changes only surge's replays and app runs with the thin-film box ticked. The call is Kyle's.
  - **Known state of the drain / tide-gate coupling (for the freeze):** books are read, not fixed, by SWMM.continuity
    (bookedPct EXP-717, nodePct EXP-721: start state, node-area, outfall half). Flap gates: vendored SWMM backs drains up
    early behind a shut gate under a held tide (EXP-708 finding, 0.49 m on the test pipe); the A10 patch (scratch, CHI
    D102) is right while shut and late reopening; the A14 stub layout (no vendor change) is right while shut and on
    reopening, with a fixed books gap of about 0.19 m3 per surcharged gate. Neither is in src. startStage (off) +
    heldStart (off) is the clean start for tide runs. Chart: project files flood-core/14-core-cycle13.png.
- **PIN B (Kyle's pick, 17 Dec 03:17Z; CHI VALIDATION-MODE.md section 6): drain + tide-gate coupling burst, at most 3
  cycles, DECISION 7 Jan 2027, frozen by 28 Jan. Owner thread "Finish drain and tide-gate coupling", branch rcq6ee (on
  80zdsl). Contract: `experiments/active/PIN-B-coupling-burst.md`.** Pinned: yes. Blocker: coupling (books reading now,
  plus a tidal input: gate state). Next scoreable result: W2/W3/W5/W6 + K7/K14 on the stub, then tidal build B on it.
  - Cycle 1 (17 Dec): EXP-708 A16 (= the amendment first written as a second "A15"): `toINP` option `gateStub` (off,
    bit-identical when off, tests in run-phase1): each gated outfall = junction + 2 m flap-gated stub conduit + ungated
    outfall, vendored SWMM, no patch. Single pipe held: J0 0.007 m from the dead end, nodePct -0.035 %; reopening within
    0.017 m of the unpatched control; V4 coupled -0.10 %. FAIL on the coupled held set as read by nodePct (E -0.19 to
    -0.23 m3 against a no-gate twin; A15 the same on all 12 W runs), with heads equal to the mm.
  - EXP-708 A17: that gap is the reading's. `nodeArea(..., { outfallDepth: true })` / `nodeOutPct` (reading only, new
    field) puts an outfall-ended conduit's far end at the outfall's own depth. Coupled W1/W4 both rules: E -0.009 to
    -0.012 m3, stub books -0.78 % vs twin -0.71 % (PASS); pipe sweep 16/17 within 0.05 m3, one miss +0.076 m3 where the
    gate drains (outside the reading's held-tide premise): FAIL as written.
  - Tidal EXP-305-r2 (tidal thread, Gated YES build, startStage): FAIL. Street 12.5 in vs 8.35 measured (line 2.3 in;
    bathtub 13.0); books -0.08 %, combined +0.108 % vs 0.1 %. Tidal's lead: a partly closed or leaky main-outfall flap
    = a gate-state INPUT, not coupling. So pin B's 305-r2 books line misses by 0.008 pt and its street miss is input-led.
  - Cycle 2 plan (proposal first): rest of the W set + K7/K14 falling tides on the stub under nodeOutPct; tidal build B
    windows on the stub vs Gated YES (SWMM alone, seconds); a leaky-flap stub (stub with a small parallel orifice) only if
    tidal names it as their input test. Owed on THE-COW, first real session: exp.py records for 708 A15/A16/A17, 724, 725.
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
