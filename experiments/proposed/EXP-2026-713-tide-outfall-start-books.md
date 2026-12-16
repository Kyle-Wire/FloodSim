# EXP-2026-713: tide-outfall SWMM books start a tide's worth of water short  (short proposal, T1)

Model / component: SWMM coupling (src/swmm.js open, app/map.js shore runs, SWMM-alone tools)   Owner (thread): Core
cycle 5   Date: 2026-12-16   Status: Proposed   Flood type: shared (tidal, compound, surge)
Disclosure: written after the diagnosis below (cloud CPU, A3 repro) and before the fix is built or scored.
Approval: standing approval 12 Dec (T1, CPU, < 1 h, DEV).

1. **Question.** Tidal EXP-305 A3 (SWMM alone, edgemere build B, 36 tide outfalls, 12 h around HW 19 Apr 2026) books
   -40.9 % raw, -41.0 % shaft-corrected, -11.4 % with the EXP-702 edge half; in and out differ by 39 m3 but storage
   ends 1,155 m3 higher. Compound EXP-520 (Beach 35, build B) books CB -4.0 %, TB -10.4 %. Where does the water come from?
   **Diagnosis (done, T0/T1, before this proposal).** benchmarks/core/exp713/repro.mjs reproduces A3 exactly (5 s).
   No setting cures it (fixed step -39.7, no lengthening -40.7, EXTRAN -56.5, MIN_SURFAREA 12 -25.5, 0.5 s step -34.6,
   cold start -41.0 %). A native build of the same SWMM 5.2.4 source with per-step storage books (scratch, not kept)
   shows **1,070 m3 of storage appear in the FIRST routing step with 0.3 m3 booked, 1,063.5 m3 of it in the 36
   conduits that touch a tide outfall**. SWMM books Initial Stored Volume at swmm_start, when a NORMAL outfall's depth
   is its normal depth (about 0: the API stage is set only after start) and each conduit's depth is the average of its
   end depths. The first step puts the outfall end at the tide and the conduit at (a1 + a2)/2: a tide's worth of
   water in the outfall halves, never booked. After step 1 the 12 h books close within 44.7 m3 (edge half 23.9 +
   junctions 20.7). The EXP-702 edge half (807 m3) caught only part of it because it is measured at open, at the
   pre-tide outfall depth, and the start used average depth, not average area.
   Setting the outfall stages after swmm_open and before swmm_start (SWMM's own init then uses them) in the native
   build: step-1 jump 1,070 -> 41 m3, raw continuity -40.9 -> -2.1 %.
2. **Prediction.** Candidate `startStage` (off by default): `SWMM.open(inp, { outfallStages })` sets each named
   outfall's stage between swmm_open and swmm_start; app shore runs (hotStage) and the SWMM-alone tools pass the
   starting stage. A3 with it: raw -2.1 +- 0.3 %, shaft + edge corrected within +-1.5 %. Heads after the first hour
   within 2 cm of off at every junction (only the start changes). Off: identical to today (-40.93 %).
   Compound EXP-520's CB/TB gap is the same start fault in part: predicted smaller, not zero (2D exchange books too).
3. **Test.** T1 cloud CPU: repro.mjs with and without the option; per-junction head difference vs off after 1 h;
   compound sandbox K4/K5/K7/K9 (benchmarks/compound/run.mjs, hot start) books with and without; new unit checks in
   the SWMM suite; npm test.
4. **Pass line.** (a) A3 fully corrected |error| <= 2 % with the option (raw <= 3 %). (b) Off byte- and number-
   identical (A3 -40.93 %, every suite unchanged). (c) Junction heads after 1 h within 2 cm of off. (d) Compound K
   cases with the option: books no worse than off, flood answers (depths at the K points) within 1 cm. (e) npm test
   passes. Any miss = FAIL as written, option stays off.
5. **Cost.** Minutes of CPU. No GPU. Tidal 305-r2 / 311 and compound 520 reruns are the owners' own runs.

## Result (append only, never edit the lines above)
16 Dec 2026 ~10:40Z, cloud CPU (FloodSim fkopqq + EXP-713). **FAIL as written on (d); (a), (b), (c), (e) pass.
Option `startStage` stays off.** The cause is found and the fix is right for the case that was asked about.
- (a) PASS. A3 (`repro.mjs --start-stage`): raw -40.93 -> **-2.115 %**, shaft -2.152 %, with the edge half (22.2 m3)
  **-1.506 %** (prediction -2.1 +- 0.3 raw, within +-1.5 corrected). Initial stored 0.908 -> 1.938 x10^6 L; in/out
  1.818/1.779 -> 1.493/1.441 (the start rush is gone). Native instrumented build: step-1 jump 1,070 -> 41 m3; the rest
  swings up to 110 m3 over the tide and ends at 76 m3 (not yet split into its parts).
- (b) PASS. Off: A3 -40.93 % as before; `open(inp)` and `open(inp, {})` give identical books (unit check).
- (c) PASS. Junction heads after 1 h within **1.32 cm** of off (349 junctions, every 10 min); before 1 h up to 12.5 cm
  (off starts with the outfall halves empty and fills them in a rush; on starts at the tide).
- (d) **FAIL as written.** Compound sandbox, hot start, shaft books, 14 cases x stage/local (kcases.mjs, kcases.json):
  books much better on 14 of 28 runs (K1 stage -33.2 -> -2.1 %, K1 local -76.1 -> -2.1, K4 -7.45e6 -> -3.2 (tiny base),
  K5 -202 -> -22, K9 local -196 -> -21, K9 stage -3.9 -> -1.1, K10 stage -2.8 -> -0.1, K3/K6/K12 -0.5/-0.6 -> 0.04/0.05),
  unchanged where there is no tide (K11, K13, K2); **worse on K7 and K14 (both rules): -1.17 -> +1.57 %** (gated
  outfalls; the shut-flap fill of EXP-708 now starts booked and the books flip sign). Flood answers: sag depth moved
  **1.2-1.45 cm on K3, K6, K12** (pass line 1 cm), under 0.1 cm elsewhere; outlet levels within 0.11 cm. Sandbox
  checks: none newly failed; several SWMM-books checks drop out with the option on because less than 10 m3 is routed
  once the start rush is gone (K1, K8). K5/K9 stay at -22/-33 %: that is the EXP-708 shut-flap fault, not this one.
- (e) PASS. npm test: all 64 suites passed (cloud CPU, after the change). GPU suite not run (no change to kernels).
Reading: the A3 / tidal EXP-305 fault is SWMM booking its start before the tide is on the outfalls, a books artefact
plus a first-hour rush that off-runs carry (up to 12.5 cm of manhole head in the first 20 min on A3). It is not lost
or made water in the exchange with the surface. Next: A1, gated outfalls (K7, K14) - start them at the junction side
level or leave them out of `outfallStages`, written before it runs; the default flip is the tidal and compound
owners' call after their own reruns (tidal 305-r2/311 can use `SWMM.open(inp, { outfallStages })` in tools/swmm305.mjs
now; app runs: checkbox `startStage`, batch input `startStage: true`).

## A1 (16 Dec 2026 ~12:15Z, Core cycle 5): the gated cases are the outfall half, not a start over-fill
Seen before writing: compound EXP-522 (startStage at Beach 35, app GPU run) books TB -10.4 -> +4.61 %, CB -3.97 ->
-0.44 % (raw SWMM continuity; the app's summary has no shaft or outfall-half terms). And, read back from this
experiment's own saved K results (post hoc, so this does NOT change the (d) verdict above): with startStage the
gated K7/K14 books close once the EXP-702 outfall half is counted: K7 -1.171 (off) vs -1.143 % (on), K14 -1.157 vs
-1.129 %, both no worse. With the stage set before start, the outfall half starts BOOKED; as the tide falls it drains
out of the books (edge half end - start = -6.22 m3), which raw continuity reads as water lost.
1. **Change.** The app's run summary keeps SWMM's own errorPct and adds the shaft and outfall-half terms
   (`SWMM.continuity(rpt, swmm.shaft)`: correctedPct, edgeHalfM3, fullyCorrectedPct). Reporting only.
2. **Prediction.** Beach 35 startStage rerun (compound's): fullyCorrectedPct within +-2 % on TB and CB, and
   edgeHalfM3 negative and of the order of the 1,138 m3 compound reads as over-fill (falling tide at the end) - if not,
   the gated over-fill is something else and A2 instruments it in the native build.
3. **Test.** Compound reruns EXP-522 with this commit (any GPU use is theirs to approve). Here: npm test (64/64 pass after the change).
4. **Pass line.** Both books within +-2 % fully corrected and edgeHalfM3 explains at least 80 % of the TB gap.

### A1 result (16 Dec 2026 ~12:45Z): FAIL as written; the start booking is checked and right; a ~390 m3 loss stays
Compound's CPU check on the saved EXP-522 outputs (boska2 0891442, exp522/cpu-books): edge half changes only -4 m3
(881 -> 877), shaft at end <= 85 m3, so fully corrected TB stays +3.5 to +4.6 %. **A1 FAIL** (the edge half does
not explain the TB gap). Zero-step open of compound's own TB520 network.inp in the native instrumented build
(benchmarks/core/exp713/native/zero-step.c; all 36 outfalls at the starting tide 0.498 m, 90 hot junctions):
- startStage books at start: gated-outfall conduits 0 -> 550.9 m3, ungated-outfall conduits 583.7 -> 1,167.4 m3
  (+1,134.6 m3, compound measured +1,138). The "257 m3 more than the 881 m3 outfall halves" is the ungated outfall
  conduits whose upstream junction starts hot: SWMM starts them FULL length at the tide, not half.
- Without startStage the same water enters in the first routing step unbooked: 562.6 + 595.9 = 1,158.5 m3. With it,
  the step-1 jump is 36.5 m3 in all. So startStage does not over-fill: both runs hold the same water after step 1.
- Hence TB's true miss is the same with and without it: off -752 m3 + 1,158 m3 unbooked start = about +406 m3 lost;
  on +386 m3 lost (4.6 % of TB's inflows). The off-run's -10.4 % hid it. CB the same way (-1,286 + 1,158 = -128 vs
  on -148 m3, under 0.5 %).
Next (A2): find the ~390 m3 TB loses. Since CB (rain) is near zero, it is tied to what TB adds. Step 1: run TB's
.inp SWMM-alone in the native build with TB's tide series and the coupler's per-node exchange (needs compound's
saved inflow/stage series) to see whether SWMM alone loses it; if not, it is in the coupled exchange books.
On gated outfalls: SWMM holds a shut-flap outfall node at the stage and fills its outlet half from it either way
(EXP-708), so starting those halves at the tide matches what SWMM does at step 1; leaving them out would bring back
550 m3 of unbooked start water. That is a bookkeeping answer, not a physics one; the physics (should water stand
behind a shut flap) is EXP-708's open question.

## A2 (16 Dec 2026 ~13:30Z): replay the SWMM side alone from an exchange log
Compound (boska2 d9d9648): TB's SWMM inflow side reconciles with the coupler (External Inflow 5,918 m3 = inlets 2,632
+ stage backflow 3,287), so the ~390 m3 is in SWMM's outflow and storage or in how the 2,413 m3 grate backflow is
booked; the saved run has no time series to tell which.
1. **Tool (built before any TB look).** Coupler option `exchangeLog` (s; app URL param `exchangeLog`, e.g.
   `tools/batch.mjs <project> --param exchangeLog=60`; compound sandbox `COMPOUND_XLOG=<dir>`): every so often each
   node's cumulative lateral volume into SWMM and each outfall's level as set; `exchange.json` in the run folder.
   `benchmarks/core/exp713/replay.mjs <network.inp> <exchange.json> [coupled .rpt] [--start-stage]` runs SWMM alone
   on it. Off: nothing logged, runs unchanged (outfall stages now go through one setter, same calls).
   Tool check (sandbox K7 stage, startStage, hot): replay books 1.573 % at a 2 s log = coupled 1.573 % exactly; 1.501 %
   at a 60 s log (in/out/final storage equal to 3 decimals).
2. **Prediction.** TB522 rerun with `--param exchangeLog=60` (compound's EXP-523, ~0.25 GPU h, theirs to approve):
   (H1) SWMM alone on the log books the same ~+4.6 % -> the loss is inside SWMM (next: native per-node books on that
   replay to find the nodes); (H2) replay closes within 1 % -> the loss is in the coupled exchange books (what the
   coupler hands SWMM vs what SWMM can deliver at a draining node, e.g. backflow asked of an empty node).
   No lean (50/50). Ruled out on sign: SWMM booking a negative lateral flow in full at a node that cannot supply it
   (routing.c books it before the depth is clipped at 0) would read as water MADE, and TB loses water.
3. **Pass line.** The replay of TB reproduces the coupled TB books within 0.5 % (else the tool is not good enough to
   decide), and then H1 or H2 is decided by whether the replay error is within 1 % of the coupled one.

### A2 result (16 Dec 2026 ~14:40Z): replay valid; the TB loss is SWMM's outlet halves behind held tide gates
Compound EXP-523 (TB rerun with `exchangeLog=60`, 0.257 GPU h; coupled books +4.613 %, .inp and sensor series
identical to TB522; files on boska2 87dc18f benchmarks/compound/results/exp523/run/).
- Tool line PASS: replay.mjs raw +4.44 % vs coupled +4.61 % (within 0.5 %). The native instrumented replay of the same
  log (native/replay-books.c) gives +4.440 % too. The replay carries 236 m3 more in and 240 m3 more out than the coupled
  run (60 s log vs 2 s exchange); the net is unchanged.
- By the raw line as written: **H1, the loss is inside SWMM.** Where (native per-step books, after step 1): of the
  421.6 m3 that storage misses against the booked flows, **-452 m3 is at the outfall ends of conduits into gated
  outfalls**, almost all of it in the first 4 h. Junctions net +30 m3. Mechanism: the coupler's tide-gate rule (`held`:
  a tideGate outfall gets its invert as the level while the node upstream is dry) drops 29 gated outfalls from the
  tide to their invert at the second exchange (row t = 62 s). SWMM then shrinks the outlet half of each of those
  conduits to the new outfall depth with no flow booked: tide water that stood in the outlet halves behind the flaps
  is deleted. This is the EXP-702 outfall-half term, and replay.mjs's edgeHalfM3 (-441 m3) measures it from SWMM's own
  outfall depths: fully corrected -0.86 %. Compound's CPU reconstruction (-4 m3) took the end depth as tide minus
  invert, but held gated outfalls end at their invert; the replay's term supersedes it.
- **A1 verdict revised to PASS on the replay** (same pass line, better measurement; recorded here, not by editing the
  FAIL above): fully corrected TB -0.86 % (within +-2 %), edge half -441 m3 = 114 % of the +386 m3 gap (>= 80 %).
- Start independence check: presetting from the t = 62 s levels (gated outfalls at invert) or not at all changes the
  start (step-1 jumps 594 / 1,178 m3, raw -2.14 / -10.12 %) but not the 421.6 m3 after step 1. With startStage the
  start is booked right; the after-start loss is the held rule's outlet-half deletion.
Reading: no flood water is lost at Beach 35. TB's raw +4.6 % is sea water deleted from behind shut flaps when the
held rule lowers their level. Read `fullyCorrectedPct` (in the app summary since A1) for these runs.
**A3 proposal (written now, not run):** apply the held rule from the first exchange and in `startStages` (a held
outfall whose upstream node starts dry starts at its invert). Prediction: the step-1 fill and the t = 62 s deletion
both vanish; raw TB within +-1.5 % on a replay of the 523 log with those levels; K7/K14 raw within 0.3 % of off.
T1 CPU, replay only, no GPU.

### A3 result (16 Dec 2026 ~14:50Z, native replay of the 523 log, held levels from t = 0): FAIL as written
Start and first interval given the t = 62 s levels (held gated outfalls at invert), lateral flows as logged: step-1
jump 24 m3 (was 594-1,178), but raw TB -2.14 % (line +-1.5 %): later in the run the held rule raises those
outfalls back to the tide as their upstream nodes fill, and SWMM fills the outlet halves unbooked (+118 m3 at the
gated outfall ends; junctions +30). So the held rule's level switches put sea water into and out of the outlet
halves both ways; raw SWMM continuity cannot close on a network with held tide gates, whatever the start.
Decision: no A3 code change. For runs with tide gates, read `fullyCorrectedPct` (shaft + outfall half), which closes
TB within 1 %. The physical question (should sea water stand in an outlet pipe behind a shut flap at all) is EXP-708's;
its A2 (a FloodSim-side gate so SWMM never sees the stage behind a shut flap) would remove these switches. Limit:
a replay keeps the coupled run's lateral flows, so it is not the run the rule change would give.
