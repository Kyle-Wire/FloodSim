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
