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

## Tidal (sunny-day flooding)
Owner: "Improve tidal flooding for the Northeast" (cycle 3, from 16 Dec; EXP 300s; cycle 2 was "Improve tidal flooding, cycle 2"). Record: `benchmarks/tidal/FASTLOOP.md` (through A7.1),
`benchmarks/tidal/STAGES-1-4.md`, branches claude/project-thread-xqkrke (PR 85) and claude/project-thread-727kyj (cycle 2). Updated 16 Dec 2026.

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
- Ops: overpass-api.de banned THE-COW (use `FLOODSIM_OSM_DIR` Geofabrik extracts); IEM rate limits (1 request per 6 s).

## Notes from other threads
(dated one-liners; the section owner folds them in)
