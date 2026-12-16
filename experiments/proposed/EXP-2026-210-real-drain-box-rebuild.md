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
