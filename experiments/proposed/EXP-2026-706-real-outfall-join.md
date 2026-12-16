# EXP-2026-706: Join real city outfalls beyond 50 m, with their published size  (short proposal, T0)

Model / component: shared drain builder (src/drainage.js synthNetwork / addOutlets, src/utilities.js)   Owner (thread): Core   Date: 12 Dec 2026   Status: Proposed
Champion commit: main ea6fae7 (after PRs 79, 80)   Candidate branch/commit: claude/core-outfall-reach-12121852   Flood type (FloodSim only): shared (compound, tidal, ponding)

Reported by compound (EXP-2026-509, -517, eyuo30 8f6f50c): the builder joins a NYC DEP outfall (8rjn-kpsh) only to a
street node within 50 m; otherwise the outfall is dropped and the network drains to outlets the builder makes itself.
Beach 59th St: 4 city outfalls 65-121 m from the nearest node, none used. Beach 35th St: trunk ROC-651 (MS4,
"DBL 12' 9\" X 6'") 68.9 m from the nearest node, not joined; the sensor drains through app-placed O341X (1.2 m pipe,
1/12.6 of ROC-651's flow area). ROC-640X (ABND, 62 m) would be picked first by a plain longer reach.

Change (every part off by default; off = byte-identical network and .inp):
- `outfallReach` (m, default 50): an outfall with no street node within 50 m joins the nearest node within the reach
  whose straight line to the outfall crosses no building cell (ponding's "not across a block" condition; proxy for "along
  a street that reaches it"). Only that one node becomes the outfall (the 50 m rule makes every node within 50 m one).
- `outfallCity` (checkbox): (a) drop outfall types ABND (abandoned) and INLT (inlet records, not outfalls);
  (b) a joined outfall with a readable `of_size` gets an outlet conduit from its node to the city point (or to the
  shore cell under shoreOutfalls) with the city section: DIA -> CIRCULAR, A X B -> RECT_CLOSED span A, rise B,
  DBL/DB = 2 barrels, nBL = n barrels, EGG -> EGG (rise = larger), unreadable -> the builder's own size (logged).
  Invert rule R0 (stated, open data has no inverts): the outlet continues the network's own invert at the minimum
  slope (node invert - minSlope x L). "FLAP" in of_size is reported, not acted on (no tide-gate field in the data).
- Every join is logged in net.stats.outfallJoins: unit id, type, node, distance, rule (50 m / reach), section, outlet
  invert and crown.

1. **Question.** Does a reach join with the city section put ROC-651 (Beach 35th) and the Beach 59th outfalls into the
   network without re-joining anything at Hamilton or the ponding boxes, and where do the R0 crowns land against mean
   low water and the 1.30 m tide flood onset? Kills the "reach + size" fix if it re-joins outfalls across blocks or
   needs a different rule at every box.
2. **Prediction.** Default: byte-identical .inp on every test network and on Hamilton/edgemere/rockaway builds.
   Reach 75 m + city: edgemere joins ROC-651 at ~69 m with 2 barrels 3.89 x 1.83 m RECT_CLOSED, ROC-640X skipped;
   rockaway joins 2-3 of its 4 (the 121 m one stays out at 75 m); Hamilton: 0-2 of its 19 JAM outfalls change node;
   ponding's 10 sensor boxes: no change at Linden, Bell, Wallabout. R0 crowns below mean low water at Inwood (NOAA datum, read
   before the T0 and written here as an amendment) for the deep trunks, so the pipe is open to every tide; the street still floods only when the tide tops the
   lowest grate (compound's note 3: the rule must not stop a tide-only street from flooding).
3. **Test.** T0 static, CPU, no solver steps. (i) cloud: unit tests in tests/run-drainage-tests.mjs (of_size parser on
   the Rockaway strings, reach join, building-crossing refusal, one-node-per-outfall, defaults identical) and npm test.
   (ii) THE-COW via RC: build edgemere, rockaway, Hamilton and the 10 ponding sensor boxes with (default) and
   (outfallReach=75, outfallCity=true, shoreOutfalls as each box's runs use it); write the join lists side by side
   (benchmarks/compound/exp706-joins.mjs). DEV only: no flood, rain or depth data is read.
4. **Pass line.** All of: default .inp byte-identical on every build; ROC-651 joined with 2 barrels of its section and
   ROC-640X not used; no join whose line crosses a building; ponding boxes Linden/Bell/Wallabout unchanged; every join
   logged with distance and crown. Drop the reach part if any Hamilton or ponding join goes to a node on another street
   by eye on the join map (reported, not tuned).
5. **Cost.** CPU minutes (builds only). No GPU. Compound's Beach 35th T3 is re-proposed only after this lands.

## Result (append only, never edit the lines above)
12 Dec 2026 ~20:05Z, THE-COW via Remote Control, CPU builds only (FloodSim f4a7ce7; outputs CHI branch
claude/project-thread-t7ljx6 66751ec, docs/validation/exp706/: exp706-summary.md, exp706-<box>.json, exp706-joins.png).
**FAIL against line 4.** 13 boxes, A = default, B = reach 75 m + outfallCity.

| Box | City outfalls | Joined A | Joined B | New | Lost |
|---|---|---|---|---|---|
| Edgemere (Beach 35th) | 12 | 1 | 4 | 3 | 0 |
| Rockaway (Beach 59th) | 4 | 0 | 1 | 1 | 0 |
| Hamilton (CR build) | 154 | 37 | 60 | 24 | 1 |
| Linden | 14 | 3 | 2 | 2 | 3 |
| W 125th / E 108th / E Gun Hill | 22 / 12 / 1 | 4 / 3 / 1 | same | 0 | 0 |
| Bell, Wallabout, Ocean Pkwy, Utica, 133rd, 51st | 0 | 0 | 0 | 0 | 0 |

- Passed: default .inp byte-identical to main on all 13; ROC-651 joined (J331, 68.9 m, 2 x 3.89 x 1.83 m box, outlet
  invert -3.08, crown -1.25 m NAVD88); ROC-640X skipped; no new join crosses a building (11 of the 50 old 50 m joins do).
- Failed: Linden changes (3 joins lost; 8 street nodes and 10 grates dropped, because two neighbouring nodes that both
  become outfalls are both dropped); not every join is logged (WIM-024 at E 108th built at 3 nodes, each with the full
  city section, logged once); 25 of the 30 new joins are DIRECT pipes of 1-12 in (a 1 in pipe behind a 0.9 m street
  pipe at Hamilton; 27 joins have a city pipe smaller than the street pipe feeding it).
- Same street (30 new joins): 8 yes, 6 no (all DIRECT, Hamilton), 16 n/a. Not judged by eye on the map.
- Low water: no NAVD88 datums at Inwood; North Channel Bridge 8517201 MLW -0.976, MHHW +0.830 m NAVD88. The three new
  trunk crowns (ROC-651 -1.25, ROC-670 -1.18, ROC-688 -1.99) sit below MLW under R0 (assumed, not surveyed).
- Bell and Wallabout have no city outfall in the box, so they test nothing here. Rockaway joined 1 (not 2-3): the other
  three are 90, 102 and 121 m away.

Learned: the reach join and the city section work where the outfall is a DEP trunk; the 50 m rule's old faults
(every node within 50 m an outfall, adjacent outfall nodes dropped) and private DIRECT pipes are what break it.

## A1 (16 Dec 2026, Core, written before any rerun; same pass line as line 4, same 13 boxes)
- outfallCity joins only DEP drainage outfalls: types MS4, CSO, STATE, HIGHWAY, GENERAL, PLANT, CLVT (culvert ends)
  stay; DIRECT (private direct discharge), INLT and ABND are left out of the join.
- With outfallCity, each mapped outfall has exactly ONE node, the nearest that qualifies (the 50 m rule's "every node
  within 50 m" stays only with outfallCity off), and the join log records every outfall node built.
- With outfallCity, a street node is never dropped for being an outfall next to another outfall: the nearer one keeps the
  outfall and the other stays a junction draining to it.
- Prediction: Linden keeps its 3 A joins and all its nodes; Hamilton's new joins fall from 24 to the MS4 ones (JAM-656,
  JAM-633 and any other MS4/CSO); E 108th builds WIM-024 once; edgemere keeps ROC-651 and ROC-670, loses ROC-506.
- Also printed in the A1 table (compound, 16 Dec): each crown against MHHW as well as MLW (a trunk crowned below MLW is
  tide-filled at every high water and leaves rain no free pipe volume then).
- Integration: PR 81 conflicts with compound's PR 73 (eyuo30) in app/map.js (3 hunks) and app/map.html (1). Compound
  merged them locally as the union (shoreLow + outfallCity + outfallReach; makeNetwork keeps PR 73's shoreMask()). Build
  A1 on a merge of PR 73 so one PR carries both (CHI rule: include unmerged branches, say so in the first line).
- Reproducibility (compound, 16 Dec, EXP-518 held builds): on CR build 0dd7e7f + PR 81, options OFF gave 263 nodes /
  233 pipes / 0 real outfalls / 27 off-site outlets vs CR's 384 / 349 / 1 / 32 (329 s vs 22 s: likely a cache miss or
  main changes on the merge). A1's T0 must also check that the options-off build of each box is byte-identical to the
  network the box's own runs used (compound FASTLOOP A3), not only to main's code on the same inputs.
