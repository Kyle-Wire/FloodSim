# EXP-2026-310: the edgemere build for the Beach 35 tide-only twin: reproducible, outfall joined, no grate in water  (short proposal, T0)

Model / component: drain builder (CR settings + Core EXP-706 A1 `outfallReach` 75 + `outfallCity`; ponding PR 88 `gutterDrop` check)   Owner: tidal cycle 3   Date: 16 Dec 2026   Status: Proposed
Champion: none   Candidate: build only   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (no FloodNet depth read)
Approval: standing approval 12 Dec (T0, CPU builds, < 1 h, DEV only), proposal pushed first.

Why: EXP-305 (GPU) must run on exactly the build compound's EXP-518 and its later rain+tide T3 use, or the twin is not a
twin. Compound found its options-off build did NOT reproduce CR (263 nodes / 233 pipes vs 384 / 349); Core's EXP-706 A1
T0 then passed for edgemere (349/349 pipes, ROC-651 at J331 68.9 m, 2 x 3.89 x 1.83 m). Ponding's EXP-205 found synthetic
grates > 0.3 m below their street node taking 56-99 % of capture in Hamilton tide runs (canal-bed J255/J257); edgemere
was not in that count.

1. **Question.** On THE-COW, from the cached inputs, at this branch's head (727kyj + PR 90 merged): (a) is the
   options-off edgemere build byte-identical to the CR network used for compound's builds (nodes, pipes, .inp hash)?
   (b) with outfallReach 75 + outfallCity, does the J225 tree reach ROC-651 (J331) with nothing else changed but the
   A1 joins? (c) how many grates in the box sit > 0.3 m below the ground under their street node or on water cells,
   and are any on the J225 -> outlet tree or within 100 m of the Beach 35 sensor?
2. **Prediction.** (a) yes once the CR commit's exact flags are used (the 263-node build left out the real-basin layer);
   (b) yes, as A1's T0; (c) 0-3 flagged grates in the box, none on the J225 tree (Beach Channel Dr has no canal bed;
   real basins are placed on surveyed points).
3. **Test.** `node tools/headless.mjs` build only (no solver steps), edgemere box, three builds: CR as recorded; CR +
   A1 options; CR + A1 + gutterDrop 0.3. Diff node/pipe lists and .inp hashes; print stats.outfallJoins and the
   flagged-grate list (id, drop below node, distance to sensor, tree). `verify.mjs --want cityDrains` on each (compound A11).
4. **Pass line (fixed now).** EXP-305 may be queued only if (a) and (b) hold. If (c) finds a flagged grate on the J225
   tree or within 100 m of the sensor, EXP-305 and compound's T3 both run with gutterDrop 0.3 (written as an amendment
   to 305 before any run, and told to compound); otherwise gutterDrop stays off (default), matching compound.
   If (a) fails, stop and hand to Core/compound: no GPU.
5. **Cost.** CPU ~10-20 min (three builds). No GPU.

## Result (16 Dec 2026 ~02:20Z, THE-COW via Remote Control, CPU build only, stub GPU, no solver step; append only)
Code: this branch's head acc8025 in a scratch worktree (sparc-scratch/tidal-c3/FloodSim-b310) with read-only hooks and
ponding's gutterDrop hunk from d262de1 (src/drainage.js only; it is not on this branch), see
benchmarks/tidal/c3/exp310/instrument.patch. Project = compound's EXP-518 edg-ctl2 (CR settings: dx 2, spacing 60, designAri
10, downspout 100, shoreOutfalls, shoreLow -0.5, csoOn off, twoWay, tideSite 01311875; outfallCity off, reach 50), warm cache
copied from Core's exp706 worktree, opened with `?utilities=all` (head's commercial-use gate holds NYC data back otherwise;
the first try without it gave the 263/233 synthetic fallback and was stopped by the cityDrains guard). City data 472 inlets
/ 12 outfalls, inlet hash faec1a20 (Core's). toINP called exactly as Core A1 did, so hashes compare.

**(a) holds.** Options off: .inp sha256 b364cfb6... = Core A1 "A" = CR. Head's own drain code (H) and the patched code with
gutterDrop off give the same hash. Nodes (384) and pipes (349) are identical to compound's EXP-509 CR dump net-edg-real.json;
541 inlets identical on node, cell, fine cell, grates, real, z (the old dump writes crest 0, head leaves it out; the coupler
reads `crest ?? 0`, so the same).
**(b) holds.** CR + outfallCity + outfallReach 75: sha fe923cc1... = Core A1 "B". J225 -> J240 -> J330 -> J331 -> O331X:
ROC-651 joined at J331 (reach rule, 68.9 m, RECT_CLOSED 2 x 3.89 x 1.83 m, outlet invert -3.084, crown -1.255 m NAVD88);
ROC-670 joined at J341 (69.5 m, 2.74 x 1.22 m); ROC-532 (DIRECT) left out, J17 no longer an outfall. J331 is on the J225
path, J341 and J17 are not (options off, the same path ran on past J331 through J206-J204-J207-J341 to O341X). Joins log:
ROC-637, -638, -694 not joined; skippedOutfalls 7. Nodes 384 -> 385 (O331X added), pipes 349 = 349; grates and inlet cells
unchanged (446 / 541). The re-solved tree: 52 nodes now drain to O331X (34 from O341X, 7 O335X, 5 O293X, 3 O52X, 2 O263X,
1 O328X); 71 nodes change invert, 13 pipes are rerouted (new from/to pair) and 78 others change attributes (size, slope, offsets or design flow). That is the drainage tree regraded
to the new outlets, no other input changed.
**(c) found flagged grates on the J225 tree and within 100 m of the sensor.** Build (ii): 42 flagged, 39 real DEP grates
more than 0.3 m below the ground under their street node (max 0.61 m) and 3 grateless gutter points (J341 0.40, J274 1.55,
J326 0.53 m); none on a water cell. On the J225 tree: J216 (0.40 m, 30.5 m from the sensor), J303 (0.31 m, 63.8 m),
J221, J222, J315, J261 (0.31-0.36 m, 105-195 m). Also within 100 m but off the tree: J200 (0.37 m, 77.5 m).
**(iii) gutterDrop 0.3 does not move any of them.** It only acts on synthetic gutter points, and every flagged grate here is
a real DEP basin (placed by head's own real-grate guard, GRATE_GUARD 0.3 m from the surveyed point). Build (iii): sha
d4563936..., 39 flagged (the 3 gutter points moved), 14 nodes and 11 pipes change against (ii): gutter cells at J12, J14,
J274, J315, J326, J341, J349; ground +0.12 m at J341/O341X (the ROC-670 node); inverts raised 1.18-1.27 m on J220-J53-J50-J52
-> O52X (J274's ground cell moved 1.27 m up). Nothing on the J225 -> O331X path changes.
verify.mjs --want cityDrains (compound 1c7be47 version; build-only stand-in summary with the project's utilityData): OK on
(i), (ii), (iii): 472 city inlets, 12 outfalls, hash faec1a20.

**Pass line as written:** (a) and (b) hold, so EXP-305 may be queued. (c) found flagged grates on the J225 tree and within
100 m, so the pass line says EXP-305 and compound's T3 both run with gutterDrop 0.3, written as an amendment to 305 before
any run and told to compound. **Caveat for whoever writes that amendment:** on edgemere gutterDrop 0.3 leaves every flagged
grate where it is (none is synthetic) and changes the O52X and ROC-670 corners of the network instead. The guard the pass
line asked for does not reach these grates. I have not written the 305 amendment and have queued nothing.
Prediction: (a) right (and the 263-node build was the commercial-use gate, or the cold cache, not missing flags); (b) right;
(c) wrong: 42 flagged, 6 on the J225 tree, 2 of them within 100 m of the sensor.
Saved: benchmarks/tidal/c3/exp310/ (exp310-edgemere.json with hashes, diffs, joins, tree walks and the flagged list;
networks/*.inp; exp310-j225-tree.png; verify.out; instrument.patch) and benchmarks/tidal/c3/tools/ (build, analysis and chart
scripts). Raw dump (1.3 MB) on THE-COW at sparc-scratch/tidal-c3/exp310/raw. Live log Flood--tidal-c3.log.
