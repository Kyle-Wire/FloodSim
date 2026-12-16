# EXP-2026-518: Beach 35 St: does the city trunk (PR 81 join) keep rain testable on 30 Oct 2025?  (short proposal, T0 + T2)

Model / component: drain builder (PR 81 `outfallReach`, `outfallCity`) + SWMM network alone (EXP-516 setup)   Owner: compound   Date: 16 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV   Approval: standing approval 12 Dec (CPU, < 1 h, DEV only)

Follows EXP-517: (a) met, (b) not met because the city trunk ROC-651 (double 12'9" x 6' box) sat 68.9 m from the nearest street node, beyond the 50 m join, so the model drained the sensor through its own 1.2 m O341X. Core's EXP-706 (FloodSim PR 81, open) adds a longer join that never crosses a building (`outfallReach`), skips abandoned outfalls and gives a joined outfall its published section with the invert carried on at the minimum slope (rule R0, `outfallCity`). This checks, before any GPU, that the fix does what Beach 35 needs and that rain stays testable once the big trunk is in. No logged depths are read.

1. **Question.** (a) With `outfallReach` 75 and `outfallCity` on, does the edgemere CR build join ROC-651 to the J225 tree (via J240/J330/J331), skip ROC-640X (ABND), give the outlet 2 barrels of 3.89 x 1.83 m, and leave every other node and pipe as before? (b) On that network, with EXP-516's exact rules (screened Inwood tide, connected part only, MRMS 15 min, two storage nodes split at the lidar sill), does rain still add >= 1 in over the sensor's pocket at the tide peak?
2. **Prediction.** (a) Yes: one reach join at ~69 m, ROC-640X skipped, R0 outlet invert below the tide peak, nothing else changed. (b) Added depth falls from 3.08 to 2.2-2.9 in at pipes x1 and from 2.18 to 1.4-2.2 in at x2 (the EXP-517 verifier's out-of-line estimate with an assumed floor), because the street pipes, not the outlet, are the bottleneck. The tide-only pocket peak rises by <= 2 cm (a bigger open path to the channel).
3. **Test.** CPU, THE-COW, scratch only (no shared builder edit): rebuild the edgemere CR network from the same cached inputs at PR 81's head (f4a7ce7) merged into the CR build commit, with `outfallReach` 75 and `outfallCity` true, everything else as CR. Part (a): diff nodes/pipes against the CR network, print `stats.outfallJoins` and `skippedOutfalls`. Part (b): EXP-516's six runs (x1, x0.8, x2; rain and no rain), continuity per run. Reported, no role in the line: the same x1 pair with a flap gate on the ROC-651 outlet (open data has no tide-gate field). A fresh verifier with no Beach 35 depths rebuilds part (b) from the scripts.
4. **Pass line (fixed now).** (a) fails if ROC-651 doesn't join J225's tree, ROC-640X is taken, the section isn't 2 x 3.89 x 1.83 m, or any node or pipe outside the new outlet changes: then PR 81 doesn't serve this box, tell Core, no T3. (b) void if any |continuity| > 1 %. Otherwise if x1 >= 1.0 in AND x2 >= 0.7 in, write the Beach 35 T3 (30 Oct 2025, rain + tide, CR + stageNet + `outfallReach` 75 + `outfallCity`, PR 75 build, watch_points.json, keep first checkpoint, fresh verifier, cap 1 GPU h, paired with tidal's tide-only twin on the same build) for coordinator approval once PR 81 merges. If x1 < 1.0 in, Beach 35 stays tide-only for H3.
5. **Cost.** CPU ~40 min (one build without the 2D solver + six SWMM runs), no GPU.

## Result (append only, never edit the lines above)

### Held (16 Dec 2026 ~01:20Z; nothing scored, no FloodNet depths read)

Core reports PR 81's own T0 (EXP-706, 13 boxes, CHI claude/project-thread-t7ljx6 66751ec docs/validation/exp706/) FAILED its line: DIRECT 1-12 in pipes joined, nodes lost where neighbours both become outfalls, one outfall built at several nodes. Core is writing A1 (DEP storm/combined types only, one node per outfall, no nodes dropped); the edgemere network changes under it (ROC-506, a 4 in DIRECT pipe at J18, goes). This experiment waits for the A1 T0 and will reuse its edgemere build. exp.py: registered, approved (standing), withdrawn "held: waits on Core EXP-706 A1 T0"; it is re-proposed unchanged when A1 lands.

Builds already made on THE-COW before the hold (sparc-scratch\compound-probe\exp518\, worktree FloodSim-cr518 = CR 0dd7e7f + f4a7ce7, build only): with both options, ROC-651 joins J331 at 68.9 m as 2 x 3.89 x 1.83 m (invert -3.084, crown -1.255 m), plus ROC-670 at J341 and ROC-506 at J18. Reproducibility flag: the control build with both options OFF did not reproduce CR (263 nodes / 233 pipes / 0 real outfalls vs 384 / 349 / 1), so before part (b) the options-off build must be shown byte-identical to the CR network (FASTLOOP A3).

### Closed (16 Dec 2026 ~02:20Z, compound cycle 3; part (a) read from Core's EXP-706 A1 T0, nothing run here, no FloodNet depths read)

Source: CHI branch `claude/core-exp706a1-1797385600` 1b36c39, `docs/validation/exp706a1/exp706a1-edgemere.json` and `exp706a1-summary.md` (FloodSim fsgkde f067f6f = PR 81 + A1 + PR 73). That build is A1's code, not the PR 81 head (f4a7ce7) this proposal was written for.

| Part (a) clause | A1 edgemere build B | Verdict |
|---|---|---|
| ROC-651 joins J225's tree | J331 at 68.9 m (reach rule). J331 is on J225's tree in the PR 81 build (cycle 2 note); not re-checked on A1's .inp | pass on the join; tree membership to recheck |
| ROC-640X (ABND) not taken | skipped | pass |
| 2 barrels 3.89 x 1.83 m | RECT_CLOSED 3.89 x 1.83 x 2, invert -3.08, crown -1.255 m | pass |
| nothing outside the new outlet changes | ALSO joins ROC-670 (MS4 9' x 4') at J341 (reach) and drops ROC-532 (DIRECT 6 in at J17, A's only join; J17 stays a street node) | **FAIL as worded** |

The reproducibility flag is settled by Core's check (b): options-off A equals the EXP-509 network that EXP-516/517 ran, byte for byte in network sections (the earlier mismatch was the cold-cache synthetic fallback, FASTLOOP A11).

By its own line this proposal ends here: PR 81 as written for does not serve the box unchanged, and no T3 follows from 518. The extra changes are what A1 was designed to do (DIRECT skipped, MS4 joined), and A1 is new code, so the part (b) question is asked again in a new proposal on A1's build, written now before any part (b) number exists: EXP-2026-519. exp.py: 518 stays withdrawn; record finish "closed: (a) fail as worded on A1 build, superseded by 519".
