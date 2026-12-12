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
