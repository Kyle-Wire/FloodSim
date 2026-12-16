# EXP-2026-207: a drop guard for synthetic grates (FLD-E4), CPU sandbox  (short proposal, T0-T3)

Model / component: FloodSim src/drainage.js synthetic grate placement (`lowest(n.p, 3)`)   Owner (thread): Improve street ponding, cycle 2   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate: branch claude/project-thread-y9ud0b, option `gutterDrop` (off by default)   Flood type: Street ponding (shared drain settings; tidal/compound benefit)

1. **Question.** EXP-205 showed synthetic grates more than 0.3 m below their street node take 56-99 % of all inlet capture in
   most Hamilton Beach runs (canal-bed grates J255/J257 at -1.62 m), while the water-mask flag misses them. Does a guard that
   only lets a synthetic grate sit on cells no more than `gutterDrop` m below the ground under its node put those grates back
   on the street, without moving anything else? Kills the guard design if it moves grates that are not D-flagged, or if
   off-by-default is not bit-identical.
2. **Prediction.** Sandbox (street 8 m wide, node on the crown, kerb gutter 0.15 m lower, a canal 1.8 m lower 2.5 m from the
   node): unguarded picks the canal cell; `gutterDrop: 0.3` picks the gutter cell. Option off or absent: every existing infra
   test unchanged and synthNetwork output identical (JSON equal) on the tee/cross fixtures. On the fixtures with the option on,
   only grates whose unguarded cell is > 0.3 m below the node move (count equal to the D count of that fixture).
3. **Test.** T2, CPU, synthetic scenes only (no real data): new cases in tests/run-infra-tests.mjs; `npm test` whole CPU suite.
4. **Pass line (fixed now).** All three hold: canal case picks the gutter; off = identical; on moves exactly the D-flagged grates.
   If any fails, the guard is redesigned before any T3. Passing makes it a candidate only: the tidal/compound owners decide on a
   T3 rerun of a Hamilton box (their results carry the effect); ponding expects no measurable change (EXP-205: < 2.5 %).
5. **Cost.** Minutes of cloud CPU, 0 GPU. Standing approval (rule 12). Cheaper test: none.

## Result (append only, never edit the lines above)
### Result (16 Dec 2026, ~02:05Z; cloud CPU; src/drainage.js option `gutterDrop` (DESIGN_DEFAULTS null = off), tests/run-infra-tests.mjs)
| Check | Result |
|---|---|
| Option absent vs `null`: network identical (nodes, ground, inletFine, pipes, inlet cells) | PASS |
| Canal 1.8 m down 2.5 m from the node, no guard: grate on the canal cell | PASS (the fault, reproduced) |
| Same scene, `gutterDrop: 0.3`: grate on the kerb gutter 0.15 m down | PASS |
| `gutterDrop: 0.3` moves exactly the grates > 0.3 m below their node | PASS (J1 only; the test's own flag first forgot the builder's edge clamp and named edge outlet O2X too: test fixed, rule unchanged) |
| `gutterDrop: 0.3` on plain ground: identical network | PASS |
| `npm test` whole CPU suite | PASS (all 63 suites, cloud, 16 Dec) |

**Pass line: PASS** (all three held). The guard is a candidate only, off by default; nothing in any report changes.
**Forecast:** held on every line.
**What was learned.** The fix is small and inert when off. Whether it changes any result is a T3 question for the tidal and
compound threads (Hamilton Beach, City Island, Beach 84 carry the effect: EXP-205); for ponding it can move at most 1-11
grates per box that took <= 2.5 % of capture. Same family, not fixed here: real-basin placement (`lowest(g, 1 m)`) has no floor
either, and the app falls back silently to synthetic inlets when the city utility fetch fails (compound thread, 16 Dec).
**Next most informative step:** tidal/compound T3 of one Hamilton box with `gutterDrop: 0.3` (their call); ponding: none needed.
