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
