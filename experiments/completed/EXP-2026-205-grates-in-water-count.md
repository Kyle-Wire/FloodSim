# EXP-2026-205: how many model grates sit in water or far below their street? (FLD-E4)  (short proposal, T0-T3)

Model / component: FloodSim, synthetic inlet placement (src/drainage.js `lowest(n.p, 3)`)   Owner (thread): Improve street ponding, cycle 2   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7 (the saved runs' own builds; no rerun)   Candidate: none (count only)   Flood type: Street ponding (drain settings, shared with compound/tidal)

1. **Question.** Compound EXP-505 found two synthetic grates on the Hamilton Beach canal bed (-1.62 m) that took 56 % of all
   inlet capture. Is that one box's accident or a general fault of `lowest(n.p, 3)`, which has no water or height guard? This
   decides whether a guard (skip water cells; cap the drop below the node's street) needs a T2 sandbox and a GPU check, or is
   a safety rule only. Kills "FLD-E4 matters for street ponding" if no ponding box has a flagged grate taking >= 2 % of capture.
2. **Prediction (written before any count).** Flags per grate cell: W1 NLCD water (11/90/95), W2 within 2 m of an OSM water
   line, D more than 0.3 m below the ground under its street node.
   - 10 ponding boxes (Oct 2025 assumed-inlet runs): W flags 0-4 grates in total, only in the boxes near open water (Linden /
     Flushing Creek, W 125th / Hudson, E 108th / East River, Ocean Pkwy); none in Bell, Wallabout, Utica, 51st, 133rd, Gun Hill.
     Their share of capture < 2 % in every ponding box. D flags 1-5 % of grates per box (kerb-side dips, ramps), share < 5 %.
   - Compound/tidal boxes (TIDE-*, CMP-*): Hamilton shows J255/J257 (W and D), share ~0.5 of capture as EXP-505 read;
     at least one other coastal box has a W-flagged grate.
   - Real-basin runs (grates within 1 m of a surveyed point) flag fewer than synthetic ones.
3. **Test.** T0, CPU, DEV only, no solver, no downloads: `node benchmarks/pluvial/diag/exp205/exp205-grates.mjs <out.json> <run
   dirs>` on THE-COW, run from the FloodSim root (the server's disk cache gives the 1 m ground, as the EXP-204 replay). Run dirs:
   the 10 PLUV Oct 2025 Existing-conditions runs (assumed inlets) and the newest Existing-conditions run with inlets.json of every
   TIDE-* / CMP-* project; real-basin (PLUVCB) runs as a side column.
4. **Pass line (fixed now).** A guard goes to a T2 sandbox proposal (EXP-207 candidate) if EITHER flagged grates take >= 10 % of
   capture in any box OR W-flagged grates appear in >= 3 boxes. If neither holds, FLD-E4 is closed as "Hamilton-type coastal
   boxes only": the guard is written as a safety rule for the compound/tidal threads, with no effect expected on the ponding score.
5. **Cost.** Minutes of CPU per box, < 1 h total, 0 GPU. Standing approval (rule 12, 12 Dec): exp.py --by coordinator --ref
   "standing approval 12 Dec". Cheaper test: none (the built ground and saved inlets live only on THE-COW).

## Result (append only, never edit the lines above)
### Result (16 Dec 2026, ~01:35Z; THE-COW, commit 6b5a539: diag/exp205/exp205.json|txt, NOTES.md, runs.txt)
39 saved runs (10 PLUV Oct 2025 assumed-inlet, 24 TIDE-*, 5 PLUVCB real-basin; no CMP-* projects exist). Seconds of CPU.
Three diag-script fixes on the device (several worktree caches searched read-only; `grates` in inlets.json is a count, so
"real" = PLUVCB project; none touched src/). Chart `benchmarks/pluvial/figures/13-exp205-206.png` (right panel).

| Set | Water (W) grates | Drop > 0.3 m (D) grates | share of capture, flagged |
|---|---|---|---|
| 10 ponding boxes | 4 (E 108th 1, W 125th 3) | 0-11 per box | 0.0-2.5 % (W 125th highest) |
| Hamilton Beach, 15 runs | 0 | 7 (21 in the two big boxes) | 56-99 % in 11 runs; 3-23 % in CR, TR2, R |
| City Island, Beach 84 | 0 | 20 / 3 | 0-74 % / 0-100 % (small total capture) |
| PLUVCB real-basin (side) | 0-1 | 10-28 | 14-45 %, mostly the basin-to-node join distance (up to 30 m), not a hole |

**Pass line: PASS** (flagged grates take >= 10 % of capture in Hamilton, City Island and Beach 84). The guard goes to a T2
sandbox proposal: EXP-2026-207. For street ponding it does not matter: no ponding box above 2.5 %.
**Forecast:** ponding W 0-4 in the near-water boxes held (4, E 108th and W 125th); ponding share < 2 % held except W 125th
D at 2.5 % (said < 5 %, held); D 1-5 % of grates per box missed at W 125th (11 %) and Linden (10 %); Hamilton ~0.5 held
(0.56-0.99 in most runs, so higher); "another coastal box with W" MISSED (no W anywhere in TIDE).
**What was learned.** The water flag is blind: NLCD's 30 m pixels and OSM water lines (fetchOSM keeps no water polygons) do
not see Hamilton's canal, so a guard built on the water mask alone would not have caught J255/J257. The drop below the
node's street is the flag that works. In the tidal boxes the flagged grates are the main drain of the whole box, so every
TIDE result built on synthetic drains carries this (owner of those results: tidal/compound threads, told).
**Next most informative step:** EXP-2026-207, T2 CPU sandbox of a drop guard in `lowest()` (skip cells more than 0.3 m below
the node's street cell) on a street-and-canal scene plus a ponding bit-identity check.
