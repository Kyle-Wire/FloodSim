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

## Result (append only, never edit the lines above)
