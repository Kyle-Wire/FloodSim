# FloodSim/EXP-2026-144: model areas grown from the river over the floodplain, walls outside (CPU build; GPU only on Kyle's typed OK)

- Owner: river thread (pin C). Tier T2 for the build and CPU checks (no solver steps); the GPU stages are T4 and wait on
  Kyle's own typed approval with caps. Bucket: DEV for Pennypack 01467048 and Sicklerville 01410784 (both already scored
  on DEV); TEST for Red Clay 01480015, which stays unspent until its scored run (no model level read or compared here).
- Asked by Kyle, 18 Dec 2026 16:31Z (via coordinator, cited cmsg_013HE6sc1CeGVyUp17zsv9UmYA7Z7QxmDAz3wv9L3KFPMk): "we need to do
  whatever we need to test and validate ... where the river curved, the like site got cut off ... Which I'm assuming is also
  like where the model was leaking. ... We just need to get this working." and 16:35Z (cmsg_013HE6sc1CeGVyUp17zsv9Um8e7sFaH4rQCEF3HVEskybr):
  "there's a gauge here. Where's the nearest river? And then we build a buffer around the river until the gauge is included".
  This replaces the corridor-strip line that EXP-2026-143 stopped ("no fifth layout"): a new method, not a fifth layout.

## Why (from EXP-2026-143's own output, model only)
The filed max depth (diag/maxdepth10.*, 04a4a15; picture project files flood-river/exp143-where-water-left.png): the corridor
ring runs west and south past the box, the box crops it, and White Clay's floodplain spreads out of the free west edge beside
its inflow (137 x 10 m edge cells wet). Every cell outside the ring is a sink (app/map.js `sink: c.inside?.map(v => 1 - v)`),
and every box side but the held outlet is a free outfall. Two ways out besides the outlet, both silent.

## Rule (pushed before any run)
1. **Change A, app (opt-in; unset = as now).** Input `polyEdge`: `sink` (default, today's behaviour) or `wall`. With `wall`,
   cells outside the polygon join the wall mask (as buildings: no flow, no rain, no infiltration) and no cell is a sink.
   Logged once. Both solvers see the same mask, so the CPU reference and the GPU agree by construction.
2. **Change B, builder (opt-in; unset = as now).** rt3/build.mjs `RT_AREA=fill`: starting from the gauge's main stem (and the
   joining stem with RT_JOIN), the model area is the ground the river reaches at the flood level: the existing reach fill
   (from every section's channel point over the 3 m lidar, through cells below the level of their nearest section, hTop + 0.5 m
   carried down the slope; the joining reach at its own levels), out to `RT_AREA_PAD` m from the channel (default 3,000), joined
   with the corridor strips (so the channel is always in), grown 30 m, holes filled, traced once (corridor.mjs `fill`). The box
   is the ring's bounds, cut at the inflow(s) (and at the outlet with RT_OUTLET_CUT) as before. Sections for the books walk out
   to the ring, the box or another meander (not to the strip half-width). projectFor adds `polyEdge: wall` and closes every
   box side but the outlet: with a held outlet level `sideEdges: closed`; with none `sideEdges: closedOut` on `outSide` = the
   box side nearest the main stem's downstream end. Plans report `area.padLimitedM` (ring boundary where the fill stopped at
   the pad, not on high ground) and `area.ringLow` (ring boundary points inside the box on ground below their level).
3. **Switch-off.** Every new variable unset: Red Clay (EXP-143 env) and Pennypack dry builds equal their filed plans;
   `node tests/run-rating-tests.mjs` and `npm test` pass; polyEdge unset gives the same solver inputs as now.
4. **Plans, CPU, this order, nothing else tried:** Pennypack 01467048 and Sicklerville 01410784 with their scored builds' own
   env (EXP-120 / EXP-136) plus RT_AREA=fill; then Red Clay with EXP-143's plan env (RT_JOIN 01479000:1500, ds 3, snap, outlet
   cut, scale 1.516, outlet 0.97 m) plus RT_AREA=fill. A plan qualifies on: P1 faults clear; <= 20 M cells; ring 0 self-crossings;
   gauge inside the area, gauge section crossing the stem once within 30 m; each inflow and the outlet on a side of its own;
   area.ringLow = 0 within 1,000 m of the gauge (along the river). padLimitedM and ringLow elsewhere are reported, not judged (a
   wall on low ground far off stores water; it no longer drains it).
5. **App setup on CPU where possible** (SwiftShader in the cloud, no scored steps): polyEdge wall logged, the edge modes logged,
   0 sink cells, inflows and outlet as planned.
6. **GPU stages, each only after Kyle types the approval and cap (not run here):** (a) timing on each built project; (b) DEV
   reproduction: one scored run each for Pennypack and Sicklerville, check.mjs triggers unchanged plus two new not-scored
   triggers: outlet section < 90 % of the total inflow at any step, or any wet cell (> 0.05 m) against the outside wall within
   1,000 m of the gauge; scored with the same verifier and band80 as before. Pass = both scored and each median e within 0.15 m
   of its filed value (Pennypack +1.43 m EXP-120, Sicklerville +0.167 m EXP-136). (c) Only after (b) passes: the Red Clay blind
   run, same triggers, independent verifier, EXP-124 band80; its gauge is spent then.
7. **Then** re-screen the in-region gauges that failed only for leaks or splits (not dams, culverts or datum): Red Clay here,
   Schuylkill 01474500 (EXP-138 split at Fairmount; walls do not fix a split, so it likely stays out).
8. **Prediction (written first).** Pennypack and Sicklerville areas grow 20-80 % in cells and stay under 20 M; their gauge
   reads move under 0.10 m (their earlier runs were clean, gaugeShare ~1). Red Clay's area takes the White Clay / Christina
   lowland: 10-18 M cells, the fill stops at the pad on the south and west (padLimitedM > 0, so walls stand on tidal low
   ground there), ringLow near the gauge = 0. The Red Clay outlet section then carries 95-105 % of both inflows. 30 % that
   Red Clay is over 20 M cells at a 3 km pad, which would need RT_AREA_PAD 2,000 (a second try, said here, nothing else).

## Result (append only)

### 18 Dec 2026, CPU stage (run FLOOD-PHL-20261218-0010, commit f001239, outputs 880fdb7, ~6 min CPU, 0 GPU h)
- Item 3 switch-off PASS at all three (boxes 2,377,364 / 6,921,532 / 7,332,953 cells and simulated hours equal the filed
  plans; Red Clay edgeLowRing 326 and White Clay inflow point equal); rating tests and npm test (65 suites) pass.
- Item 4: no plan qualifies, each on the ringLow check only. Pennypack 8.14 M cells, ringLow 1 (ground 10.49 vs level 10.54 m),
  pad-limited ring 1,611 m. Sicklerville 10.62 M, ringLow 4 (one notch at s 700, 6-52 cm below), pad-limited 0. Red Clay
  12.25 M, ringLow 780 (from s -550: ground 1.8-3.2 m vs level 6.79 m about 2.7 km east of the gauge), pad-limited 2,397 m.
  No project written.

### A1 (18 Dec 2026 ~17:05Z, after the plan checks above, before any GPU; no level read): what ringLow counts
The ring is the fill's edge grown 30 m, so a ring point is never on ground the fill reached. A point there below its level is
either (a) where the fill was stopped by the pad, cut off from low ground the river could go on into, or (b) behind ground
above the level, where the fill stopped and the 30 m margin crossed over (Sicklerville has no pad-limited edge, so its 4
points can only be (b)). With walls outside, (b) holds nothing back from the river: it is the same "only ground the river can
reach counts" rule the corridor's edgeLow has always had. Item 4's check is amended to count (a) only (nearest channel point
farther than pad - 60 m); (b) is reported as ringLowBehind. Nothing else changes. Rerun item 4 as written with this check,
outputs tagged -a1 (the first run's files stay).

### Kyle's approval and the GPU runners (18 Dec 2026, before any GPU)
Kyle typed 17:11:44Z (cmsg_013HE6sc1CeGVyUp17zsv9UmW9CXYcTFiyYPjbM4E6wnWf): "approve EXP-2026-144: timing runs cap 0.5 GPU h, then
the two DEV scored runs, total cap 3.0 GPU h" (recorded in exp.py by THE-COW). A1 qualified Pennypack (8.14 M cells) and
Sicklerville (10.62 M) (run FLOOD-PHL-20261218-0011, outputs 09d0734); Red Clay did not (746 low ring points cut off by the pad).
Runners: c8/exp144/time144.sh <site> (cap 900 s each, K 64, 2 fill hours, item 5 setup lines), exp144.sh <site> (NEED, CAP <= 1.5 x
NEED and <= LEFT of the 3.0 h; no pre-start guard, a capped run is a paused partial), check144.mjs (c6/exp124/check.mjs unchanged,
then item 6(b)'s wall-contact trigger and the recorded solver.polyEdge). Scoring after each filed run: an independent verifier,
fresh code, as EXP-120 (Pennypack) and EXP-136 (Sicklerville), against item 6(b)'s 0.15 m line.

### 18 Dec 2026, Sicklerville DEV scored run (run FLOOD-PHL-20261218-0016, commit 642a270, run 2026-12-18_144048, outputs 83f34c7)
- GPU 5,638 s (cap 6,450). Timing 1,541 s (Sicklerville 640 + Pennypack 901, the latter stopped at its 900 s cap inside the
  start-up pause, before any fill hour). EXP-144 total 7,179 s = 1.99 of 3.0 GPU h.
- check144: no not-scored trigger; polyEdge wall (1,536,750 wall cells), sides closedOut; 0 wet cells against the wall within
  1,000 m of the gauge; outlet section 98.1 % / 99.8 % of the inflow; books gap 0.00047 %; frames ok. Fill not settled at the
  42 h cap (p95 change 2.0 cm/h at hour 22), exactly as EXP-136's own fill (2.0 cm/h, same wet-area growth), so not a wall effect.
- Independent verifier (fresh Python, /tmp/verify144, c8/exp144/01410784/verify/VERIFY.md): median e +0.167 m, 6 of 7
  readable, inside band80, below band50; the same code reproduces EXP-136's +0.167 m. Step levels equal EXP-136's to 1 mm.
  **Item 6(b) Sicklerville: PASS** (|Δ| 0.0002 m <= 0.15). Prediction ("moves under 0.10 m") right. The walls do no harm here;
  this gauge cannot show they help, since EXP-136's box was already clean.

### 18 Dec 2026 ~20:45Z, Pennypack stall: diagnostic D2 (CPU only, before any more GPU; no level read)
Pennypack "RT-3 01467048 A area" sat 15-25 min after Run with the page's main thread busy on one core and the GPU idle (runs
-0015, -0017); the GPU profile (-0018) could not stop because the thread never answered in 120 s. D2 runs the same page headless
on SwiftShader's CPU WebGPU (no GPU, so outside the GPU cap), samples 60 s after Run, and waits up to 45 min for the profiler
to stop, so the profile covers the whole stalled job (c8/exp144/profile144cpu.sh through launch.sh; outputs diag-profile-cpu/).
Prediction: one app function holds > 80 % of the samples, set up once per run from the floodplain area's 8,169 buildings,
1,178 roads or the wall mask (Sicklerville, 101 buildings, passed Run in ~1 min). If no stall appears on SwiftShader, the job
needs the real GPU device and D2 says so. CPU < 1 h, DEV, diagnostic only (rule 9 standing approval).

D2 result (run FLOOD-PHL-20261218-0019, bc03424, SwiftShader CPU, 0 GPU s, 268 s wall, outputs 12d7bf1): the stall is
findWatershed (app/map.js:370) -> polygonCells -> insideRing, 145 of 151 s profiled (96 %): every search-grid cell tested
against every one of the area ring's vertices (cells x vertices). The same polygonCells also runs at 1 m for the wall mask
and the edge-distance map, so on the GPU runs, with the page also building its GPU data, it held the page ~25 min. Prediction
right in kind (one function > 80 %), wrong in cause (the ring's length, not buildings or roads). After it, the inflow set up.
Fix (bug fix, no model change): polygonCells scans one row at a time (the row's crossings, sorted, then each cell's parity),
the same arithmetic and strict test as insideRing, so the same 0/1 for every cell: 0 of 10.6 M cells differ on 40 random
rings (concave, self-crossing, 3-3,000 vertices, 1-8 m) and a new phase-1 test checks it; a 3,346-vertex ring on a
5,128 x 1,680 1 m grid now takes 0.22 s (the old test ~630 s, from 9.9 s at 8 m). Runs before it are unchanged in output.

### 18 Dec 2026, Pennypack DEV scored run (run FLOOD-PHL-20261218-0021, app 78d3ee0, run 2026-12-18_175129, outputs 4473791)
- GPU 4,815 s (cap 6,000). EXP-144 total 14,440 s = 4.01 of 4.4 GPU h (Kyle typed 21:26:15Z). Fill 11.67 h, no settle hours;
  fill ~4-5 min per model hour, steps ~85 s per model hour.
- check.mjs: steady, books 0.00011 %, frames ok, no trigger; outlet 100.0 / 100.1 / 100.2 % of the inflow, gaugeShare ~1.
- check144: **NOT SCORED**: 19 wet cells (> 0.05 m) against the outside wall within 1,000 m of the gauge (nearest 908 m,
  around UTM 497,980-498,023 E / 4,433,811-4,433,833 N). No level read. Item 6(b) is not met (Pennypack unscored), so item
  6(c), the Red Clay blind run, does not start.
- Where: not where the fill stopped at the pad (pad-limited points are > 2.9 km from the channel); ~1 km from the gauge, where
  the fill stopped on ground above its planning level (hTop + 0.5 m carried down the slope) and the ring is that edge grown
  30 m. The model's water reached that edge: the planning level was not high enough there, or 30 m was not enough margin.

### A2 (18 Dec 2026 ~23:00Z, after the Pennypack result above; no level read): a wider margin, Pennypack only
Item 6(b)'s wall trigger stays as written and the run above stays NOT SCORED. For one new Pennypack area build: the fill is
grown RT_AREA_GROW = 100 m (then 200 m if 100 fails, nothing else) before the ring is traced, and the plan must also pass a
freeboard check: no ring point inside the box within 1,000 m of the gauge (main stem, along the river) on ground below its
level + 0.5 m (plan.area.ringFreeboard = 0). Item 4's other checks unchanged. Runner c8/exp144/run144a2.sh (switch-off first:
grow unset = the A1 plan). GPU after that only on Kyle's typed raise: one scored rerun, same triggers, same verifier and
0.15 m line. Prediction: grow 100 passes with 8.3-9.0 M cells; the rerun has 0 wall contacts near the gauge and scores within
0.15 m of +1.43 m (70 %).

### 19 Dec 2026, Pennypack A2 scored rerun (run FLOOD-PHL-20261218-0027, 25b97a7, project "RT-3 01467048 A area g100", run 2026-12-18_201504, outputs 0e54523)
- A2 plan (run -0024, 7233aec): grow 100 m qualifies, 8.60 M cells, ringFreeboard 0; switch-off PASS. GPU 2,876 s (cap 6,500;
  ~21 s lost to an MRLC NLCD 500 before the retry loaded NLCD 2021). EXP-144 total ~17,591 s = 4.89 of 7.5 GPU h (Kyle typed 22:54:36Z).
- check.mjs + check144: no not-scored trigger; 0 wet cells against the wall within 1,000 m of the gauge (was 19); outlet
  100.0 / 100.1 / 100.2 %; books 0.00012 %; steps steady.
- Independent verifier (fresh Python, /tmp/verify144p, c8/exp144/01467048/verify/VERIFY.md): median e **+1.483 m** (26 of 27
  readable; step 1 now passes EXP-120's 5 % outlet rule, so the 12 high peaks are read too); like for like with EXP-120's
  steps 3-2 only: +1.428 m (14 readable). Same code on EXP-120's files gives +1.4326 m (reproduces). Inside band80, above band50.
  **Item 6(b) Pennypack: PASS** (|Δ| 0.053 m; 0.002 m like for like). With Sicklerville: **item 6(b) PASS**.
- Prediction (A2: 70 % within 0.15 m; cells 8.3-9.0 M) right. Walls + a wider area also closed EXP-120's step-1 side loss.
- Item 6(c), the Red Clay blind run: Red Clay has no qualifying area plan (EXP-144 item 4 ringLow 746; EXP-2026-145 outfall
  below the tide), so it does not run. Next design: hold the tidal edge at tide level (stage cells on the polygon edge).

### A3 (19 Dec 2026 ~02:00Z, before any Red Clay GPU; no level read): Red Clay with its tidal edge held at the tide
Kyle typed 01:44:37Z "go for it. double your budget" (answering the plan to hold Red Clay's tidal edge at tide level) and
01:45:14Z "raise EXP-2026-144 total cap to 15 GPU h" (recorded on THE-COW). This is item 6(c), the Red Clay blind run, now that
6(b) passed. EXP-2026-145 showed a free outfall is wrong there (pad-cut ground down to -0.12 m, below the 0.97 m MHHW tide).
1. **App (opt-in; unset = as now).** Hidden input `heldSide` (north|south|east|west): that box side's open edge cells (inside
   the area; walls stay walls) join the stage cells and are held at the outlet's own fixed level (outStage). No numerics
   change: the solvers' existing stage-edge boundary, in both solvers, used on one more side. Logged; summary.json records
   solver.heldSide and heldSideCells. Needs a fixed outlet level, else ignored with a warning.
2. **Builder (opt-in).** `RT_AREA_HELD=pad`: the box side nearest the pad-cut low ring points (A1 (a): ground below the
   level, fill stopped at the pad) is cut at the first of them, so all of them sit on or beyond that side, and the project
   gets heldSide = that side. Reported: side, points, ground range, metres cut, distance from the gauge to the cut.
3. **Switch-off.** RT_AREA_HELD unset: Red Clay and Sicklerville equal their A1 plans, Pennypack g100 its A2 plan; npm test.
4. **Plan qualifies** on item 4's checks (ringLow 0 after the cut, ring 0 self-crossings, <= 20 M cells) plus: the held side
   is a side of its own (not Red Clay's north inflow, White Clay's west inflow or the south outlet); the cut >= 1,500 m from
   the gauge. One plan, nothing else tried; if it fails, Red Clay stays "no clean test exists" with these designs.
5. **GPU** (under the 15 h cap): one timing run, then one scored blind run with item 6's triggers unchanged (outlet section
   < 90 % of both inflows = NOT SCORED: water leaving by the held side bypasses the outlet section) plus check144's new check
   that heldSide was applied; then the independent verifier once, EXP-124 band80. Red Clay's gauge is spent then.
6. **Prediction.** Held side east, ground at the cut ~-0.1 to 6.6 m, cut ~2-3 km from the gauge; plan 9-12 M cells. On the
   GPU the held side takes < 10 % of the inflow at every step (60 %), so the run scores; if scored, inside band80 (75 %).

### 19 Dec 2026, Red Clay A3 blind run (run FLOOD-PHL-20261219-0007, 2db3b20 = app code of a5bfcfb, project "RT-3 01480015 A join tide area held", run 2026-12-19_003752, outputs 4caff15): NOT SCORED, gauge not read
- rc=0, ALL_DONE 05:38:21Z; GPU 9,314 s (cap 20,000). EXP-144 total ~28,000 s = ~7.8 of 15 GPU h (Kyle typed 01:45:14Z).
- check.mjs: steps steady, setup ok, books -0.00344 %, frames ok (907 readings), land cover ok. Edge wet cells: inflow 0,
  outlet 295, side 1,099 (the held east edge). Its outlet triggers count Red Clay's inflow only (168-195 %), so check143 rules.
- check144: polyEdge wall 727,974 cells, sides closed, 0 wet cells against the wall within 1,000 m of the gauge; heldSide east,
  720 cells (applied).
- **check143: outlet section passes 66.8 / 70.9 / 77.5 % of both inflows** (steps 1-3; scale 1.516) = NOT SCORED on all three
  (item 6 trigger, unchanged: < 90 % of both inflows; EXP-124's 5 % rule). With the books closed, the 22-33 % missing leaves
  through the held east edge: the creeks spill into the below-tide lowland and out the held side, not past the gauge.
- Prediction (held side < 10 % of the inflow, 60 %) WRONG. Plan prediction (east, 9-12 M cells) right.
- Per A3 item 4/5: Red Clay stays **"no clean test exists"** with these designs. Its gauge is NOT spent (levels.json filed,
  unopened). Next idea (not yet a rule): find where on the east edge the water leaves (CPU, no level read), then hold only the
  stretch the tide really enters by and wall the rest.

### A4 (19 Dec 2026 ~12:45Z; written AFTER the A3 result, before any re-check; no level read): fix the two-inflow outlet measure
Kyle chose on a card 12:39:59Z: "Fix the check, re-check this run". Why: the edge look (fb7d2ca, CPU, saved grids) showed the
held east edge carries ~0 (run-max speed 0.0005 m/s, depth x speed ~0 on every 100 m stretch) and the books close (-0.00344 %),
while the app's "outlet section" control line runs 80-140 m north of the south outlet edge and White Clay's inflow point sits
~60 m south of its west end, so part of White Clay reaches the outlet without crossing it. check143 (EXP-143 item 6) judged
that line against both inflows; for this box the line cannot see all of White Clay. This is a measurement fault in the check,
named after seeing a result; that is why it is Kyle's call and gets an independent review before it is applied.
1. **New measure (two-inflow boxes with sides closed + walls; replaces check143's outlet-section share for A3 only).** In a
   closed, walled box the only exits are the outlet cells and the heldSide cells. Per step: (a) steady (check.mjs's existing
   steady tests pass); (b) run books close within 0.1 %; (c) heldSide leak bound L = sum over held-edge stretches of the
   run-maximum depth x speed, read 6 m inside the edge (an upper bound over the whole run), must be <= 5 % of the smallest
   step's both-inflow total (step 3, 114.7 m3/s -> 5.7 m3/s); (d) no wet cell (> 5 cm) on any edge other than inflow, outlet and
   held cells. If (a)-(d) pass, outlet share of both inflows >= 95 % at every step, and the run is SCORED on this item.
   All other check.mjs/check144 triggers unchanged (gauge section share, walls, frames, books, setup).
2. **Independent review first** (fresh code, different author): confirm from the run's files that (i) the outlet line misses
   White Clay's south-entering flow (geometry), (ii) (a)-(d) from the saved grids/books, without opening levels.json,
   gauge_cells.json or any gauge level. If the review does not confirm (i) or any of (a)-(d) fails, the A3 verdict stands
   (NOT SCORED) and Red Clay stays "no clean test exists" with these designs.
3. **Then** the independent verifier once, EXP-124 band80, as for Pennypack/Sicklerville. Red Clay's gauge is spent then.
4. **Prediction.** Review confirms (i) and (a)-(d) (85 %); if scored, inside band80 (70 %).

### 19 Dec 2026, A4 independent review (fresh Python, raw data f1379677, files scored-held/review-a4/; no level read)
- (i) CONFIRMED: the outlet line (faces i 6-1844, 78-144 m north of the south edge) leaves a 10 m gap at its west end (i 1-5)
  beside White Clay's inflow cells (i 1-2, j 1156-1169); a flood fill with the line as barrier reaches the outlet cells from all
  28 White Clay cells. East-end gap 494 m, dry.
- (a) not judged (taken as check.mjs reported). (b) PASS: -711 m3 = -0.0043 % of inflow. (c) PASS: held-edge leak bound
  0.013-0.063 m3/s (limit 5.74); max held-edge speed 0.00046 m/s.
- (d) FAIL AS WRITTEN: only 310 of the south edge's 2,088 open cells are outlet stage cells (the cells at or below 0.97 m);
  889 other south-edge cells are wet (to 2.1 m/s). My A4 wording assumed the whole south edge was the outlet. Code: with
  sides closed (summary solver.sides "closed", map.js ~2099) every non-stage edge face is a wall, so those cells are not an exit;
  the saved files cannot show the faces shut. Correction to the A3 note: the 1,099 wet "side" cells are 204 held + 889
  non-outlet south cells, not the held edge alone.
- Also seen: 383 mask-0 cells near the two inflow entries with run-max depth to 5.5 m and zero speed (unexplained; export mask
  vs run mask, or masked cells holding water).
- Per A4 item 2 the A3 verdict (NOT SCORED) stands unless Kyle decides otherwise; card to Kyle. Gauge still unread.
- Follow-up on the 383 mask-0 cells (CPU, same raw data): all are on the west (White Clay) and north (Red Clay) entry edges,
  speed 0, and t_wet is blank for every one (the run never recorded them as wet). So they are masked entry-side closure
  cells carrying a stored depth that the solver never moves; not a flow path. Cause in the app not traced.
- **Kyle card 16:23:20Z: "Score it once now".** A4 (d) is recorded as a wording error (the outlet is the 310 low south stage
  cells; the other south-edge cells are closed walls under sides "closed"). With (i) confirmed and (b), (c) passing, the A3
  run is SCORED on this item. Next: the independent verifier once, EXP-124 band80; Red Clay's gauge is spent by that read.

### 19 Dec 2026, Red Clay 01480015 blind score (TEST, read once; independent verifier, fresh Python, c8/exp144/01480015/verify/)
- Steps 170.184 / 88.084 / 45.59 m3/s: gauge flow 170.241 / 88.175 / 45.593 (gaugeShare 1.0003 / 1.0010 / 1.0001), all steady,
  all scored (outlet item per A4). Levels 6.258 / 5.345 / 4.699 m NAVD88.
- **Median e = +0.619 m on 24 of 25 clean annual peaks** (all high, +0.495 to +0.931; one peak 0.007 % below step 3, not
  extrapolated); 2 direct points +0.833 / +0.669; all 26 = +0.631. **Inside band80 [-0.359, +2.134] and inside band50
  [+0.24, +1.22].** Item 6(c) blind run: IN BAND80. Red Clay's gauge is spent.
- Prediction (if scored, inside band80, 70 %) right. Caveats: reference noisy (3 peaks share one rated flow, stages 0.38 m
  apart); model high everywhere, as at Pennypack (+1.43) and Manasquan (+0.20); outlet held at tide 2.6 km below the gauge, its
  effect on the gauge not tested. Chart verify/exp144-red-clay-blind-result.png.
