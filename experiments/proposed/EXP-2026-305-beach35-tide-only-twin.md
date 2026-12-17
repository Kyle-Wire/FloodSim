# EXP-2026-305: Beach 35 St tide-only twin on the real-drains build (H3 drain path, second box)  (short proposal, T3)

Model / component: FloodSim coupled 2D + SWMM: real NYC drains (CR settings: real basins + outfalls, shoreOutfalls, shoreLow -0.5, shore grate guard, stageNet=true) + Core EXP-706 A1 (`outfallReach` 75, `outfallCity` true)   Owner: tidal cycle 3 ("Improve tidal flooding for the Northeast")   Date: 16 Dec 2026   Status: Proposed
Champion: connected bathtub at Inwood (EXP-301)   Candidate: the build above   Flood type: Tidal (the tide-only half of compound's H3)   Region: new-york-city-ny (moves new-york-city-ny.flood-tidal, model gate D)   Bucket: DEV
Approval: GPU, ~45 min, cap 1 GPU h, coordinator via exp.py (`--by coordinator`). Not a final exam. Queue only after EXP-2026-310 passes.
Independent verifier: a fresh subagent with no Beach 35 depths scores the saved run (summary.json, watch points, score.py) before the verdict is recorded.
Live log: per SPARC-CONVENTIONS, `Flood--<run_id>.log` (run id from tools/os/runs.py; if THE-COW lacks tools/os, `Flood--tidal-b35.log`).

Why a GPU run and not a lighter test: the land path at the sensor (1.651 m) is above the tide peak, so the only way the
model can wet the sensor is through the pipes; the network-alone SWMM tests (compound EXP-515/516/518) give the pocket
level with the street held fixed, but not the 2D spread back out of the grate. The bathtub cannot answer it. Rain is
clean (compound EXP-512 step 0: 0 mm MRMS at the sensor in both windows).

Event and inputs (already in the DEV record, written in EXP-512 before any run): 19 Apr 2026 high tide (replay date
2026-04-18, edgemere box), edge = Inwood 01311850 (peak 1.542 m NAVD88 at 01:54Z; the Rockaway Inlet step does not
apply). Sensor Beach 35 St / Beach Channel Dr: onset 00:47Z, peak 8.35 in, 81 min to peak; onset level 1.297 m (Inwood
scale); point lidar 1.212 m. Bathtub at peak 13.0 in (miss +4.65 in). Read = FASTLOOP A5 (median wet surface on open
cells within 5 m minus point lidar, floor 0; wet = read >= 2 in).

1. **Question.** H3 at a second box: with real drains and the city trunk ROC-651 joined, does the tide reach the
   Beach 35 sensor through the pipes on a dry tide, at about the right time and depth? Kills: "the drain path is a
   Hamilton-only effect" (if it works) or "real drains + city outfalls are enough for drain-path sensors" (if not).
2. **Prediction (written now).** The sensor wets through J225 before any land path (a holds). With the 2 x 3.89 x 1.83 m
   trunk open to the bay (no flap gate: the city data has none), the pocket tracks the tide closely, so the model sits
   between the observed 8.35 in and the bathtub 13.0 in, nearer the bathtub: peak 10.0-12.5 in (best guess 11.3, miss
   about +3 in, so (b) fails narrowly), onset 5-30 min EARLY (model wets once the tide passes ~1.26 m; the sensor waited
   until 1.297 m). I put (b) passing at 30 %. Books: combined |raw| <= 0.1 % with stageNet; SWMM corrected <= 1 %.
3. **Test.** One GPU run, tide only, edgemere, build from EXP-2026-310 (b) (gutterDrop as 310 decides), watch_points.json
   with the sensor and the J225 grate cell, first checkpoint kept, PR 75 shaft-corrected books printed. Scored by
   `benchmarks/tidal/score.py` (A5) and by the verifier. Printed beside, no role in the verdict: bathtub at Inwood and
   Rockaway Inlet; the same run's water at J225 and in the ROC-651 trunk; outflow/inflow through every outfall.
4. **Pass line (fixed now; same as compound EXP-512 A1 so the twin and the rain run read alike).** H3 is supported at
   Beach 35 if all hold: (a) the sensor is wet (A5 >= 2 in) before the land path is wet at it, and model onset is within
   +-20 min of 00:47Z; (b) |peak miss| <= 2.3 in (half of the bathtub's 4.65 in); (c) loss through off-site free
   outlets < 5 % of the box's tide inflow; (d) combined |raw| balance <= 0.1 %, stageBackflow and multiPipeReturns
   printed. Fail on (a) or (b) = H3 not supported at the second box (the drain path exists but is too open, or absent).
   Fail only on (c) or (d) = books fault, to Core, no verdict. If (a) holds and (b) fails high, the next lead is a
   partial gate / check-valve leak (Thelen et al. 2024) on the trunk, as its own proposal, never tuned on this run.
5. **Cost and gate.** ~45 min GPU on THE-COW (EXP-304 on a larger box took 0.41 GPU h), cap 1 GPU h: stopped at 1 h
   with no verdict. `SPARC_EXP=FloodSim/EXP-2026-305` + Live log, through `tools/gate2/wait_for_gpu.sh`, behind flood
   jobs already queued. Detached, checked every ~45 min. Compound reuses the build and this run as the tide-only twin
   for its Beach 35 rain+tide T3 (30 Oct 2025), which is a separate approval.

## A1 (16 Dec 2026 ~02:40Z, before any run; after EXP-310, no Beach 35 depth read)
- EXP-310 (a) and (b) hold: the options-off edgemere build is the CR network (sha b364cfb6), and A1 options give fe923cc1
  with J225 -> J240 -> J330 -> J331 -> O331X (ROC-651, 68.9 m, 2 x 3.89 x 1.83 m, crown -1.255 m). The run may queue.
- EXP-310 (c) found flagged grates on the J225 tree, so by section 4 this run uses gutterDrop 0.3, the same build as
  compound's EXP-520 CB/TB (d4563936). EXP-310 also showed gutterDrop moves only synthetic gutter points: the six flagged
  REAL basins on the tree (J216 0.40 m below its node, 30.5 m from the sensor; J303 0.31 m, 63.8 m; J221, J222, J315,
  J261) are unchanged, and the J225 path is unchanged. So the guard is applied as the line says but does not test them.
- Added to the printout (no role in the verdict): tide inflow through J216 and J303 at the sensor pocket, as a share of
  all grate exchange within 100 m. If J216 + J303 carry more than half of it, the result is labelled
  "grate-placement-sensitive" and any verdict carries that label; testing those grates is a new proposal, not this run.
- Code: FloodSim claude/project-thread-c3zw4v = PR 87 + PR 90 + PR 88 merged (drainage.js: PR 73's real-grate
  shoreWater guard and PR 88's gutterDrop kept together). NYC DEP drains open with ?utilities=all (research run, as
  every CR run so far). No run id: THE-COW has no tools/os yet; Live log Flood--tidal-b35.log by hand.
- Prediction and pass line unchanged.

## A2 (16 Dec 2026 ~02:45Z, before any run or build of the run; no Beach 35 depth read)
- A1's gutterDrop 0.3 is withdrawn: PR 88 has gutterDrop only as a drainage.js option with no app input, so an app run
  cannot set it without new wiring, and EXP-310 showed it moves none of the six flagged real basins and leaves the J225
  path unchanged. The run uses build B (sha fe923cc1: CR + outfallReach 75 + outfallCity, gutterDrop off), the same build
  as compound's EXP-520 CB/TB (A4). The J216 + J303 printout and the "grate-placement-sensitive" label stay.
- Prediction and pass line unchanged.

## A3 (16 Dec 2026 ~08:55Z, retry 305-r2 held before its GPU gate; no 305 output exists, no Beach 35 depth read)
- Seen first: compound's EXP-520 TB on this same build B (tide only, 30 Oct 2025, Inwood) reports SWMM continuity
  -10.4 % (the network creates water) and street water at 1.578 m against a 1.591 m tide (boska2 88febcd). Pass line
  (d) cannot hold on a build that does that, so a GPU run now would most likely end as "books fault, no verdict".
- Added precondition before any GPU (CPU, minutes): SWMM alone on the build B network (the .inp from the fe923cc1 build),
  tide only, Inwood 19 Apr 2026 as the outfall stage on every tide-feeling outfall, 12 h around high water, no 2D surface
  (overflow lost), PR 75 shaft-corrected books printed beside raw. Report raw and corrected continuity, the J225 / J216 /
  J303 node heads at high water, and inflow/outflow through O331X (ROC-651). The GPU run may queue only if |raw| <= 1 %
  and |corrected| <= 1 %. Otherwise 305 waits for Core's fix of the TB fault, with this check handed to Core as a second
  case; its GPU approval and cap are kept, unused.
- Prediction: the check fails (continuity worse than -1 %) because TB's fault sits in the network, not the date.
- Prediction and pass line for the GPU run unchanged.

## Result (append only, never edit the lines above)

**Attempt 1, 16 Dec 2026 03:03-03:34Z: failed before solving (gauge 502). No verdict.**
- Three tries on build B (FloodSim 9ea1102; .inp sha fe923cc1 confirmed on the CPU first) each stopped at project open:
  USGS NWIS IV answered 502 (proxy after 503s from nwis.waterservices.usgs.gov) for the Inwood 01311850 series, the
  storm came back null and batch failed with "Cannot read properties of null (reading 'durationMin')". The GPU solver
  never ran. GPU slot held about 563 s wall over the three tries (0.017 GPU h on the last); exp.py closed
  FloodSim/EXP-2026-305 as failed with 0.16 GPU h charged.
- Retry: FloodSim/EXP-2026-305-r2 (coordinator approval 16 Dec, <=1 GPU h; retry after NWIS 502), cap 0.84 GPU h so the
  total stays at 1 GPU h. Same build, project and settings. Both NWIS replies the app asks for (Inwood IV 17-19 Apr, and
  the 00045 bbox for 12-17 Apr, which has no gauges) were fetched at 03:5xZ and put in the run's server cache; the run
  sets FLOODSIM_OFFLINE=waterservices.usgs.gov so it never fetches them live. Queued behind EXP-120 and EXP-520.
- Tooling finding for Core (not patched here): a null storm from a failed gauge fetch should stop the job before the
  GPU gate, not after it.

**305-r2 held before its gate, 16 Dec 2026 08:52Z (A3).** The waiter passed all three CPU checks (storm 08:42:40Z:
18 Apr 2026, rain off, 0 mm over 2280 min, water level USGS 01311850; OSM 08:50:11Z: new-york extract, 1186 buildings,
715 roads; drains 08:50:37Z: sha fe923cc1, rebuild equal, 385 nodes, 349 pipes, 472 city inlets, 12 outfalls) and was
stopped in its pre-gate yield, before wait_for_gpu.sh and the exp.py gate: no GPU claim, 0 GPU h. exp.py
FloodSim/EXP-2026-305-r2 left "approved" (cap 0.84 GPU h, unused) on the coordinator's word.

**A3 precondition, 16 Dec 2026 ~09:05Z (CPU, SWMM alone, no 2D surface): FAILED. Precondition failed, waits on Core.**
- Set-up: the app's own network on FloodSim e61bd3d (identity sha fe923cc1, 385 nodes, 349 pipes), written with toINP as
  the app writes it (pressurise = twoWay, swmmRouting(): SLOT, routing step 1 s, variable 0.75, MIN_SURFAREA 1.2,
  lengthening on; hotStage = the starting tide -0.96 m). Run .inp sha 7f5b7fb9. 12 h from 2026-04-18 19:54Z to
  04-19 07:54Z around high water 01:54Z. Inwood 01311850 (62620, ft NAVD88 x 0.3048, 6-min, cached curl copy, peak
  1.542 m) set every 60 s on all 36 tide outfalls (toStream or tideGate, the coupler's streamOutfalls) as max(stage,
  invert). No lateral inflow, no 2D surface. 0 off-site free outlets on this build.
- Books (SWMM, 10^6 L): external inflow 1.818, external outflow 1.779, flooding 0, initial stored 0.908, final stored
  2.063. Raw continuity -40.93 %. PR 75 shaft-corrected -40.98 % (shaft water 2.5 -> 3.7 m3). With the outfall-half
  term (EXP-702 edge half, +807 m3) -11.36 %. All three fail the A3 line (|raw| and |corrected| <= 1 %).
- At high water (t = 6 h, tide 1.540 m): heads J225 1.528 m (ground 1.136), J216 1.548 m (ground 1.339), J303
  1.535 m (ground 1.589); maxima 1.532 / 1.552 / 1.541 m. The heads follow the tide within about 1-2 cm; J225 and J216
  stand above their ground (pressurised junctions, no surface to spill to).
- C347 (J331 -> O331X, ROC-651; O331X toStream, not gated, invert -3.084 m): 1358 m3 out to the outfall and 1368 m3 in
  from it over the 12 h; peaks 1.03 m3/s out, 1.13 m3/s in. Flow instability index 23 (4th highest).
- SWMM's own highest node continuity errors: J115 3.31 %, J169 3.03 %, J202 2.51 %, J201 1.84 %, J171 1.84 %.
  Steps: min 0.24 s, 99.8 % at 1 s, 0.01 % not converging.
- Seen: the final store (2063 m3) is 1155 m3 above the initial one (908 m3) with the tide back near its start (-0.64 vs
  -0.93 m), while the external in/out differ by only 39 m3; that gap is the error. With the edge-half term, -11.4 % is
  close to compound TB520's -10.4 % on the same build.
- Prediction (A3: fails, worse than -1 %): held. GPU run not queued; its approval and cap are kept, unused.
- For Core as a second case: benchmarks/tidal/c3/exp305/a3/ (a3-swmm-alone.inp, .rpt, .json with the 10-min trace,
  inwood-01311850-iv-2026-04-17_19.json, a3-instrument.patch) and tools/swmm305.mjs (re-runs it in about 11 s after the
  build).

## A4 (17 Dec 2026 ~02:45Z, tidal cycle 5, EXP-2026-315; before any 305 run; no Beach 35 depth read)
Seen first, and why the line changes: A3's precondition (SWMM alone, |raw| and |shaft-corrected| <= 1 %) cannot be met
by a run with startStage even when nothing is lost, because SWMM's first routing step stores 41 m3 that its Initial
Stored Volume never held (Core EXP-716; reading term `startJumpM3` / `bookedPct`, EXP-717, PASS, on main). With
startStage, A3 reads raw -2.12 %, fully corrected -1.51 %, bookedPct -0.31 % (S) and raw +12.15 %, fully -1.27 %,
bookedPct -0.08 % (H, the app's held rule on 32 gated outlets). Those A3 numbers are already seen, so this line does
not let A3 pass by itself: it needs tides it has not seen (EXP-316) and a check that H's books do not close by deleting
sea water (EXP-317). Written before 316-318 run.
- **Run settings for 305-r2.** As A2 (build B, sha fe923cc1), plus `startStage` on (app checkbox, Core EXP-713). If
  EXP-317's held-consistent start (G) passes AND Core puts it in the app before 305-r2 is queued, G is used and said so;
  otherwise the app's rule as it stands (S start + held rule = H). No other change.
- **Precondition P (replaces A3's line; all CPU, SWMM alone, cloud).** (P1) A3 window, 19 Apr 2026 Inwood, H:
  |bookedPct| <= 1 %. (P2) On every EXP-316 fresh tide, H: |bookedPct| <= 1 %. (P3) The held rule's books close is not
  a deletion of running sea water: under H, |edgeHalfM3| minus |edgeHalfM3| of the same tide under G (start-only
  artefact removed) <= 5 % of the window's external inflow, on A3 and every 316 tide. Any miss: 305-r2 stays held, case
  to Core, approval and cap kept unused.
- **GPU pass line, books part (d) only, replaced.** Combined |raw| balance <= 0.1 % (unchanged, coupler books);
  SWMM side |bookedPct| <= 1 % read from the run's own .rpt with `SWMM.continuity(rpt, swmm.shaft)` (was "SWMM
  corrected <= 1 %"). stageBackflow, multiPipeReturns, startJumpM3 and edgeHalfM3 printed. (a), (b), (c) unchanged.
- Prediction for the GPU run unchanged here; EXP-318 may sharpen it by its own dated amendment before any run.

## A5 (17 Dec 2026 ~03:20Z, after EXP-316/317/318 were run and read; disclosed as post hoc; no Beach 35 depth read)
- Seen: P1 holds (A3 H bookedPct -0.08 %), P2 holds (EXP-316: H |bookedPct| <= 0.60 % on six unseen tides), but **P3
  FAILS as written** (18.7-76.6 % of inflow). The line was mis-specified: |edgeHalf H| - |edgeHalf G| is the start fill
  itself (the tide startStage puts behind the 32 shut flaps, 398-546 m3), not the running deletion it was meant to
  bound. By the rule, 305-r2 stays held on A4.
- P3 replaced by **P3'** (the quantity A4 meant): running deletion = |edgeHalfM3(H) + F|, F = edgeStart(H) -
  edgeStart(G) (the start fill), <= 5 % of the window's external inflow. On the seven tides already run it is 0.00-0.22 %
  and G's heads equal H's to 0.00 cm, but that is seen, so P3' counts only on six more tides fixed now and fetched after
  this is pushed: NOAA 8518750, same rule as EXP-316, on 2024-02-03, 2024-07-03, 2024-12-03, 2025-03-03, 2025-08-03,
  2025-12-03. P1-P2 are re-read on them too (H |bookedPct| <= 1 %), and, for the case where Core puts G in the app,
  G |bookedPct| <= 1 % on them. Any miss: 305-r2 stays held.
- Prediction sharpened by EXP-318 (undamped drain path: J225 peak 1.0 cm under the Inwood peak, 1 min late; J225
  reaches its ground 1.136 m at 00:22Z and the sensor wet level 1.263 m at 00:41Z): onset 00:41Z +- 10 min (6 min
  early, (a) likely holds); peak 11.0-13.0 in, best guess 12.0 (the pipes add no damping, so only grate capacity and the
  2D spread can hold the pocket under the bathtub's 13.0 in). (b) passing: 20 % (was 30 %). Pass line unchanged.

**Precondition P (A4 + A5), 17 Dec 2026 ~03:35Z, cloud CPU: HOLDS. 305-r2 may queue.**
- P1: A3 H bookedPct -0.08 %. P2: H |bookedPct| <= 1 % on the six EXP-316 tides (worst -0.60 %) and on the six A5
  tides (worst +0.58 %). P3 (A4) failed as written (mis-specified, see A5). P3' on the six A5 tides: running deletion
  0.00-0.07 % of inflow (<= 5 %). G (if Core puts it in the app): |bookedPct| <= 0.36 % on the A5 tides.
- 305-r2 still needs, before its gate: startStage on in the project's saved settings, a run id from tools/os/runs.py,
  SPARC_EXP=FloodSim/EXP-2026-305-r2 (approved, cap 0.84 GPU h, unused), a Live log, and the GPU queue. Not queued by
  this cycle (cloud only).

**305-r2 result, 17 Dec 2026 (run FLOOD-NYC-20261217-0001, GPU 03:02:09-03:23:30Z, 0.356 GPU h of 0.84, rc 0;
files benchmarks/tidal/c5/exp305r2/, commit 1e67f8c). Scored by an independent verifier subagent from the committed files.**
- Settings: the 16 Dec r2 project copy, with only startStage = true (A4) and ckEvery 4; build sha fe923cc1, 0 mm rain,
  stageEdge off, sides free.
- (a) **CANNOT TELL**, though the proxy says it holds. The highest surface within 5 m minus the point lidar reaches 2 in at
  00:41:14Z, 6 min early; the true A5 median can't be earlier. The watch points store only the max and deepest values,
  not the median. The J225 grate wets first. The peak surface of 1.530 m is below the 1.651 m land-path sill.
- (b) **FAIL.** A5 peak 12.5 in against 8.35 observed, a miss of +4.16 in; the line is <= 2.3 in. The bathtub gives 13.0 in.
- (c) **PASS.** Off-site free outlets: none, 0 %.
- (d) **FAIL, narrowly.** Combined raw is +0.108 %; the line is <= 0.1 %. SWMM bookedPct is -0.078 % (recomputed with
  SWMM.continuity on the .rpt; raw +3.78 %, fully corrected -0.54 %). startJump 40.9 m3, edgeHalf -351.8 m3,
  stageBackflow 4,653 m3, multiPipeReturns 0.
- **Verdict by section 4: H3 NOT SUPPORTED at Beach 35** (fails on (b)). The drain path exists and wets the sensor
  about on time, but it is too open: the pocket sits near the bathtub level.
- Printout: J216 + J303 carry 0.9 % of the grate exchange within 100 m, so the run is not grate-placement-sensitive.
  The other DEV sensor, Beach Channel Dr / Beach 38th, reads A5 3.1 in against 5.5 observed, with the bathtub at 5.2.
- Forecast score (A5): peak 12.5 in, inside 11.0-13.0 (best guess 12.0); onset proxy 00:41Z, the predicted value;
  (b) given 20 %, failed. The A5 forecast held.
- Next lead, by section 4: a partial gate or check-valve leak on the ROC-651 trunk, as its own proposal and never tuned
  on this run. Not started: Kyle paused model work on 17 Dec. Lesson: a run that needs an A5 onset must save the median
  read over time, not only the max and deepest values.
