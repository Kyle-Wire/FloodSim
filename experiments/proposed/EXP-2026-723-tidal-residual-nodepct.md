# EXP-2026-723: is tidal's last ~0.3 % (EXP-312 build B, startStage) SWMM's node-area term?  (short proposal, T1)

Model / component: SWMM.continuity readings (src/swmm.js; reading only)   Owner (thread): Fix shared FloodSim solver faults, cycle 12   Date: 2026-12-17   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-47ol78   Flood type: Core (asked by tidal)

1. **Question.** The coordinator relayed tidal's "~50 m3 residual at J115/J169/J202". EXP-716 traced 41 of ~52 m3 to
   SWMM's start state and EXP-717's `bookedPct` reads S at -0.31 % (H -0.08 %), inside tidal's +-1 % line. Is the rest
   EXP-720's node-area term (junction storage moved on node areas, not booked)? EXP-721's `nodePct` reads it.
2. **Prediction.** Same committed A3 .inp, same Inwood tide, run312.mjs modes S and H, current src: |nodePct| <= |bookedPct|
   in both (S <= 0.31 %, H <= 0.08 %) and inside +-1 %. Raw and bookedPct identical to EXP-312/717's json (no flow change).
3. **Test.** T1, cloud CPU, `EXP312_MODES=S,H EXP312_TAG=723 node benchmarks/tidal/c4/exp312/run312.mjs`. DEV (EXP-305 A3 window, already spent as DEV).
4. **Pass line.** Both modes |nodePct| <= |bookedPct| + 0.02 pt and raw/bookedPct unchanged to 3 decimals. If nodePct is
   worse, the residual is not the node-area term and the J115/J169/J202 item is closed as "read by bookedPct" only.
5. **Cost.** Cloud CPU minutes. No GPU, no THE-COW launch (no run id). Standing approval 12 Dec (T1, DEV).

## Result (append only, never edit the lines above)
2026-12-17 ~03:20Z, branch claude/project-thread-47ol78 (`benchmarks/tidal/c4/exp312/exp312-723.json`). **FAIL as written
(S passes, H does not).** Raw, fully corrected and bookedPct identical to EXP-717 (S -2.115 / -1.506 / -0.310 %; H
+12.147 / -1.274 / -0.079 %). nodePct: S -0.036 % (PASS, the S residual is the node-area term: node storage -8.3 ->
-16.5 m3 unbooked), H +0.195 % (worse than bookedPct -0.079: FAIL). H's held rule deletes sea water inside the edge
term, so the node term over-corrects it there. Reading for tidal: with startStage alone the build-B books close to
-0.04 % once SWMM's start jump and node-area term are read; the "J115/J169/J202 ~50 m3" item is closed (EXP-716:
start state; EXP-717 + 721: read). Tidal may name nodePct for S-type runs by its own amendment; for held-rule runs
bookedPct stays the better reading.
