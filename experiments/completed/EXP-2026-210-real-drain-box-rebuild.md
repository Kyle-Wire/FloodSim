# EXP-2026-210: rebuild the 10 sensor boxes with real NYC drains and prove the city data loaded  (short proposal, T0)

Model / component: shared drain builder (src/drainage.js, src/utilities.js nycdep) at the ponding boxes   Owner (thread): Improve street ponding for the Northeast (cycle 3)   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate: branch claude/project-thread-xbcjwz (= PR 88 + Core PR 90 outfall join A1 + compound PR 89 cityDrains check)   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** Core (EXP-706) and compound (FASTLOOP A11) found that a failed city fetch silently falls back to synthetic
   inlets, and that the saved PLUV-* GPU runs at our 10 boxes carry no city data. Before any real-drain experiment here:
   (i) which saved real-drain (PLUVCB-*) runs really loaded city inlets, and (ii) do fresh builds of all 10 boxes with
   `utilities=all` (NYC DEP basins 2w2g-fk3i, outfalls 8rjn-kpsh) plus `outfallCity` (A1) and `outfallReach` 75 m load
   them every time? (iii) What does the Wallabout network drain to: these facts set EXP-211's outlets. Kills nothing; it
   decides whether a real-drain baseline exists and corrects any run that was labelled "real" by project name only.
2. **Prediction (before any build).**
   (i) Of the saved PLUVCB runs (probe 5: Linden, W 125th, Wallabout, Bell, Utica), >= 4 pass `verify.mjs --want cityDrains`;
       Linden passes (its fall 11.5 -> 5.0 in needs the real basins).
   (ii) 10 of 10 fresh builds pass cityDrains; city inlet count per box within 5 % of the saved
       `sparc-data/pluvial-a6/<project>.box-basins.json` used by the CPU replays (EXP-201..204).
   (iii) Wallabout: 0 city outfalls joined (none mapped in the box, EXP-706 T0); every outlet is a builder-made off-site
       edge outlet; >= 3 manholes in the dip lie below the lowest outlet's street; the dip low is the lowest street ground
       in the box. Outfall joins at the other 9 boxes equal EXP-706 A1's table (same commit family).
3. **Test.** T0 static, THE-COW CPU, builds only (no solver step, no rain or depth read). (i) `node benchmarks/compound/verify.mjs
   <run> --want cityDrains,drains` over every saved PLUVCB-* run. (ii) Build each box twice (warm cache, then with the city
   responses removed from a scratch copy of the cache, to show the check catches a fallback), record `summary.utilityData`,
   net.stats (realInlets, grates, outfallJoins, offsiteOutlets) and the cityDrains verdict. (iii) For Wallabout: every
   outlet (name, street, invert, D, where on the box edge), dip low and manholes below the lowest outlet street.
   DEV only. Run id from `tools/os/runs.py new` if THE-COW has it, else by hand per the brief.
4. **Pass line (fixed now).** A real-drain baseline EXISTS if 10 of 10 warm builds pass cityDrains, every scratch-cache build
   FAILS it (the check works), and inlet counts are within 5 % of the saved basin files. Any saved PLUVCB run that fails
   cityDrains is relabelled synthetic in EXP-205's and FASTLOOP A6.1's results (append-only notes), and its numbers are not
   used as real-drain evidence again.
5. **Cost.** CPU minutes on THE-COW, 0 GPU. Standing approval (rule 9: T0, CPU, < 1 h, DEV).

## Result (append only, never edit the lines above)
### Result (16 Dec 2026 ~03:20Z; THE-COW worktree FloodSim-pond3, commit dd46d38, merged as 462895e; builds only, offline)
Outputs `benchmarks/pluvial/diag/exp210/` (exp210-summary.txt, exp210-builds.json, exp210-saved-runs.json, boxes/*.json,
NOTES.txt). Caches copied (not moved) from FloodSim-pluvial and Core's FloodSim-exp706 (NYC Open Data answers fetched 12 Dec);
both build modes ran with FLOODSIM_OFFLINE=all. No CHI tools/os on THE-COW yet: launched by hand, Live log
Flood--pond3-exp210.log [1/20]..[20/20] ALL_DONE. exp.py accepted propose / approve (standing) / finish.

(ii) Fresh builds, utilities=all + outfallCity + outfallReach 75: **10 of 10 pass cityDrains; 10 of 10 no-city builds fail
it; city inlet counts equal the saved box-basins files exactly at all 10** (Ocean 134, Bell 121, Utica 89, 133rd 124,
Wallabout 157, 51st 109, Linden 94, Gun Hill 77, W 125th 99, E 108th 94). City outfalls in the box: 0 at six boxes, Linden 14,
Gun Hill 1, W 125th 22, E 108th 12; joins Linden 1, Gun Hill 1, W 125th 3, E 108th 5 of 7 (EXP-706 B: 2, 1, 4, 3; not traced,
this branch carries A1 and gutterDrop).
(i) Saved real-drain GPU runs: only 5 exist. PLUVCB-Q-whitestone (Linden, 11 Dec) PASSES (94 inlets, hash ace8ad16 = the
fresh build). PLUVCB-S1-e108, -S1-gunhill, -S1-linden, -S2-linden FAIL cityDrains, but their drawn infrastructure layer
holds 94 / 77 / 94 / 94 basins, the same counts as the city data: the check reads only summary.utilityData and cannot see
basins that arrive through a layer. Probe 5's Wallabout, W 125th, Bell and Utica projects were never run.
(iii) Wallabout: all 21 outlets are builder-made off-site edge outlets (no city outfall mapped in the box); lowest outlet
street 3.494 m (O67X, S edge), highest 6.904 m; lowest outlet invert -0.96 m. Dip low 3.116 m on a road cell 6.9 m from the
sensor (sensor cell 3.457 m). 18 of 141 manholes stand on street below the lowest outlet street, four of them within 20 m
of the sensor (J27 3.103 m at 8.5 m, J28 3.148 m, J18 3.015 m, J26 3.15 m); 10 city grates within 30 m.

**Pass line: MET** (a real-drain baseline exists for all 10 boxes, and the check catches a fallback).
**Relabelling clause:** by its letter the 4 S1/S2 runs would be relabelled synthetic. They are NOT relabelled: their inputs
show the city basins (a layer, same counts). Disclosed deviation; they are marked "real basins via layer; cityDrains blind"
until verify.mjs compares a layer's inlet hash with the city hash (told to Core and compound).
**Forecast:** (i) MISSED (1 of 5 pass, not >= 4; the reason is the check's blind spot, not a fallback). (ii) held.
(iii) held for outlets and dip manholes; "dip low = lowest street in the box" MISSED (a single 2.838 m cell 229 m away,
possibly a stray kerb cell as in A6.3); joins equal EXP-706 MISSED at 3 boxes.
**What was learned.** Every ponding box can now be built on real city basins with proof; the CPU replays' basin files are
the same data. Wallabout drains only through free edge outlets, and four dip manholes sit lower than every outlet street:
any trunk head above ~3.0-3.1 m at the box edge must come up through those grates first. Next: EXP-2026-211.
- Note (16 Dec ~02:50Z, from Core): the join "differences" were against EXP-706's first (pre-A1) table; Core's A1 join lists
  (CHI branch claude/core-exp706a1-1797385600) match ours id for id at Linden, W 125th, E 108th and Gun Hill. Forecast (iii)'s
  join clause therefore HELD. Core's verify.mjs (EXP-711, FloodSim PR 93) now checks layer basins by hash; the 4 S1/S2 runs
  are re-checked with it (result appended below).
- Layer re-check (16 Dec ~03:00Z, Core's EXP-711 verify.mjs from PR 93 at 42f7324, scratch copy; output
  `diag/exp210/recheck-layer.txt`): with `--city-hash` = the fresh EXP-210 build's inlet hash, all 4 S1/S2 runs PASS (layer
  hash 305cf434 / 2a380032 / ace8ad16 / ace8ad16 = the city build's, same points in the same order); control whitestone PASS.
  With `--city-points <box-basins.json>` all 4 fail because that option reads p.lon/p.lat and these files are NYC Open Data
  records (the_geom): a tool bug, reported to Core. **The 4 runs are real-basin runs; no relabelling.**
