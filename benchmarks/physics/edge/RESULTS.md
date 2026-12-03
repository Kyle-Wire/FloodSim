# Edge sandbox (PV-ED): results

*1 Dec 2026, FloodSim 72bc76b, CPU solver, 10 m cells, 4 h per case. Cases and hand answers: `CASES.md` (committed
89600cd before any run). Every number: `results.json`. Sandbox result, not validated.*

![edge sandbox](edge-sandbox.png)

| Case | Setup | Largest miss against the hand answer | Pass (≤ 0.05 m) |
|---|---|---|---|
| B1 | edge held at normal depth | 0.002 m | yes |
| B2 | edge held 1 m high (backwater) | 0.012 m (at 3 km) | yes |
| B3 | edge free | 0.06 m above a critical-depth control near the edge | reported |
| B4 | floodplain n 0.12 | 0.003 m | yes |
| B5 | 2 m of channel hidden under lidar water | 0.003 m | yes |

Books: inflow, outflow and storage agree to under 0.001 % in every case.

**What it says.**
- **The 2D solver is not the problem.** Given an edge level, roughness and channel, FloodSim carries the backwater up
  the river the way 1D hydraulics does, within about 1 cm over 3 km. FloodSim's free edge draws the river down
  slightly less than a critical-depth control would: 0.24 m at 500 m and 0.12 m at 1 km.
- **The answer is set by three inputs, each big enough on its own to explain the real misses:**
  - the edge level, since most of an edge error reaches a 1 to 3 km town box (64 % at 1 km, 36 % at 2 km);
  - floodplain roughness, +0.43 m going from 0.06 to 0.12;
  - the channel lidar cannot see, +0.34 m for 2 m hidden.
- So round 4's direction holds: a measured downstream level, NLCD roughness and a bankfull channel (CHI
  `FLOOD-WALLS-4-PLAN.md` A1, A2).

## B6: an embankment 1 km below the town

*Case written in `CASES.md` (6afe950) before it ran. Reported, sign only.* A road embankment across the floodplain
1 km above the held edge leaves 120 m of the 660 m valley open. The edge is held at normal depth (4.335 m).

| Distance above the edge | 500 m (below it) | 1,500 m | 2,000 m | 3,000 m | 4,000 m |
|---|---|---|---|---|---|
| Water above the bed line | 4.327 | 4.653 | 4.555 | 4.429 | 4.372 |
| Rise over normal depth | −0.01 | **+0.32** | +0.22 | +0.09 | +0.04 |

As expected in sign: the reach above the embankment stands up to 0.32 m above normal depth and the rise fades
upstream like B2's backwater; below it the river is at normal depth. Books close to under 0.001 %.

**What it says.** One unmodelled structure below a town raises the town's water by about a third of a metre. A
normal-depth edge cannot see it and comes out low, which is the sign of every round 2 gauge miss. Together with
bank roughness (+0.43 m) and the hidden channel (+0.34 m) it can account for round 2's −0.49 and −1.30 m misses,
and it is why round 4 starts from a measured level below the town rather than from normal depth.

**Next sandbox cases (not run):**
- B7: a reach carried 0.5, 1 and 2 L below the box with a wrong far-end level, to check the outlet test in E4
  (1D already answers it: 0.36 m of a 1 m error is left at 2 km, 0.03 m at 5 km);
- B8 (the bankfull carve on a hidden channel) ran as part of CHI `walls_e4.mjs --selftest` and is recorded in CHI
  `FLOOD-WALLS-4-PLAN.md` A3.

## B9 and B10: the river's own shape (1 Dec 2026)

*Cases written in `CASES.md` (0302d3b) before they ran. CPU solver, 10 m cells, 4 h.*

![B9 and B10](edge-sandbox-b9-b10.png)

| Case | Result | Pass |
|---|---|---|
| B9 second valley beyond a ridge, 2D | 4.333 to 4.338 m against the hand answer of 4.335 m; the second valley stays dry | yes (0.003 m) |
| B9, 1D as E4 built it (every panel below the water counts) | 4.115 m at 500 m, falling to 3.274 m at 3 km (heading for 3.09 m) | reproduces E4's low misses |
| B9, 1D with only connected water (`sectionHydraulics(..., { connected: true })`) | 4.349 to 4.395 m | matches 2D within 0.06 m |
| B10 rapids; edge 1 m high (a) against at normal (b), above the rapids | a − b = 0.000 m at 1.6, 2.1 and 3.1 km | yes |
| B10 against the critical-control hand answer | +0.015 to +0.027 m | yes (within 0.10 m) |

Books close to under 0.001 % in every run.

**What it says.**
- **The 2D solver is right in both cases.** It keeps a dry valley dry behind a ridge. It also holds a critical control
  at rapids: a downstream level does not leak past it.
- **The 1D reach tool was wrong.** `sectionHydraulics` counted low ground beyond a ridge as flowing water. On B9 that
  put the river 1.06 m low after 3 km, which is the size and sign of E4's misses (CHI `FLOOD-WALLS-4-RESULTS.md`).
  Counting only water connected to the channel fixes it. HEC-RAS does the same thing with ineffective flow areas.
- **Rock River's low marks** (0.3 to 0.9 m low above the town's rapids) are not a solver leak past the rapids, since
  B10 passes. What remains is the ground model: the rapids' height and the channel as the lidar sees them, and bridges.
  This is the next lead.

`connected` is off by default, so every existing FloodSim result is unchanged. CHI's reach tools turn it on.

## B11 (2 Dec 2026): a disconnected pit lower than the river bed

The case is in `CASES.md` and was written before the fix. It runs as a check in `tests/run-outlet-tests.mjs`.

| Pit level | Connected profile at the last section | Pit filled to 110 m |
|---|---|---|
| 110 m | 101.665 m | 101.665 m |
| 99 m | 101.665 m | 101.665 m |
| 90 m (below every bed) | **1,267.473 m before the fix**; 101.665 m after | 101.665 m |

- **Pass**, after the fix.
- **The fault:** `stepUp` took the section's lowest point as the bed. With connected water only, levels between a lower
  pit and the river bed have no wet area, and the critical-depth test read that dry band as subcritical.
- **The fix:**
  - with `connected` set, the step starts from the channel's own bed (`channelIndex`);
  - a dry level is never subcritical.
- **Every-panel mode (the default) is unchanged:** its bed is still the lowest point, where water is always wet just
  above.
- **The cost:** this fault is why CHI's E5 (rule M′ on 40 gauge pairs) came out 35 to 1,940 m high on 29 of 34 pairs.
  B9 missed it because its dry valley stood above the river bed.

## B12 (2 Dec 2026): water spilling over a ridge

Case: `CASES.md`, written before it ran. Script: `node benchmarks/physics/edge/b12-1d.mjs` (FloodSim f7ad6fb).

**Result: FAIL on rule 1, pass on rules 2 and 3.**
- **No blow-up.** No level runs away; the largest step between flows 5 % apart is 0.15 m.
- **Rule 1 fails.** Once the river reaches the ridge top (8 m, at about 4,050 m³/s), the edge's normal depth is pinned
  at the crest for every larger flow up to 6,000 m³/s. Over that range, the level 3 km upstream wobbles between 7.87 and
  8.07 m instead of rising.

| Q (m³/s) | Edge (normal) | 3 km up |
|---|---|---|
| 3,859 | 7.889 | 7.889 |
| 4,052 | 8.000 | 7.975 |
| 4,690 | 8.000 | 7.941 |
| 5,171 | 8.000 | 8.065 |
| 5,986 | 8.000 | 7.869 |

**Why.** With connected water, the side valley joins all at once at the crest, so conveyance jumps. A wide range of flows
then has its only steady level at the crest. HEC-RAS's manual names the same kind of break in the energy curve, at
levees and ineffective areas. Each section's step lands a little either side of the crest, and that is the wobble.

**Size.** At most 0.16 m, and only for levels near a ridge top. It is a known limit of rule M′, not the E5 fault (B11).
E6 runs as registered. If E6 fails near such levels, the next sandbox step is HEC-RAS's treatment: an
ineffective area that stays ineffective until the water stands a set height above the ridge, and a search over several
critical depths.

## B13 (2 Dec 2026): a low-roughness patch far from the river

Case: `CASES.md`, written before it ran. It runs as a check in `tests/run-outlet-tests.mjs` and in CHI's
`walls_e4 --selftest`.

| | Connected level 3 km up |
|---|---|
| B9 section, no patch | 4.356 m |
| Barren patch (n 0.030) beyond the ridge, before the fix | **3.980 m** (the patch was taken as the channel) |
| Same, after the fix | 4.356 m |

**Pass**, after the fix.
- **Fix:** `cutSections` stores the channel index it found from the ground (`c`) and the lidar water band (`band`).
  `channelIndex` prefers `c`.
- **Real-river size of the fault** (CHI E6, 39 gauge pairs): the median miss was 20.6 m with NLCD banks against 1.04 m
  with plain banks on the same sections. One pixel 75 m up a valley side lifted a whole 90 km profile.

## B14 and B15 (3 Dec 2026; run in CHI `walls_e4.mjs --selftest`, checks 9 and 10)

| Case | Before (CHI E7 tool) | After (CHI A10) | Expected | Result |
|---|---|---|---|---|
| B14 gauge 300 m off the line | top channel point 172 m from the channel; depth 4.392 m vs 4.349 m | 0 m; 4.349 m vs 4.349 m | ≤ 8 m, ≤ 0.05 m | FAIL → PASS |
| B15 8 m water band | carved 16.52 m | 3.30 m | ≤ 4.50 m | FAIL → PASS |

Both fixes are in CHI, not FloodSim. `joinAtGauge` projects the upper gauge onto the flowline, and the carve spreads
over at least the bankfull width. CHI checks 1 to 8 still pass; check 1's formula now names the bankfull-width floor.

## B16, B16b, B16c and B17 (3 Dec 2026; CHI `walls_e4.mjs --selftest`)

| Case | Before (CHI E8 tool) | After (CHI A11) | Expected | Result |
|---|---|---|---|---|
| B16 as written (2 %, against normal depth) | top section at 3,000 m, −2.00 m | at 3,130 m, +0.60 m | ≤ 0.05 m | FAIL: wrong reference, the reach is supercritical (addendum) |
| B16b (0.2 %, against normal depth) | −0.26 m | 0.000 m | ≤ 0.05 m | FAIL → PASS |
| B16c (2 %, against critical depth) | −2.60 m | 0.000 m | ≤ 0.05 m | FAIL → PASS |
| B17 (15 m channel, 9.6 km valley) | 2.196 m vs 2.337 m (−0.14 m) | 2.337 m vs 2.337 m | ≤ 0.10 m | FAIL → PASS |

The fixes are in CHI's `cutReach`, not FloodSim:
- sections are spaced evenly at no more than 200 m, so the last one falls on the gauge;
- the channel is sampled at 4 m within ±300 m of the line, and at the wide step beyond.

## B18 (3 Dec 2026): FloodSim's riverbed carve, as is and scaled by BED-1

Case: `CASES.md`, written before it ran (4fdbd62). 2D CPU solver, 5 m cells, 2 h, the edge held at normal depth.
Levels are the water surface above the bed line at the channel centre, at x = 250 to 3,000 m.

| Case | Carve dc (hand / carved) | 2D level | 1D, carved grid section | Hand (parabola) | Share of B5's 0.345 m bias closed (2D) |
|---|---|---|---|---|---|
| B1, the true channel | | 4.335 | | 4.335 | 1 |
| B5, no carve (configuration A) | 0 | 4.680 | | 4.680 | 0 |
| B18a, Bieger nationwide (configuration B as written) | 0.56 / 0.55 m | 4.617–4.619 | 4.617 | 4.625 | **0.18** |
| B18b, BED-1 scaled | 2.17 / 2.16 m | 4.394–4.396 | 4.395 | 4.444 | **0.83** |

**Pass (machinery), both.**
- The carve's dc matches the hand value within 0.01 m.
- The 2D level matches the 1D normal depth of the carved grid section within 0.002 m everywhere.
- The books close to 0.000 %.

**Reported.**
- **Configuration B as written barely matters here.** The Bieger nationwide curve gives a 21 m wide, 1.04 m deep
  channel at 344 km². Less the 1 m bank above the flat water, it carves 0.55 m and closes 18 % of the missing-bed
  bias.
- **Scaled by BED-1, it closes 83 %** on the 5 m grid. The hand parabola says 68 %. The grid's stepped parabola holds
  more area than a true one: on 8 cells across, the mean depth is 0.78 dc, not 0.67 dc. At the 1 to 2 m cells the
  app uses, the answer moves toward the hand value.
- The rest of the gap to B1 is the parabola's shape against this valley's rectangular channel, not the scale.
- This is one valley, built so that BED-1's width is its true width. It shows what the carve can do, not what it does
  on RT-2's rivers. Nothing here reads RT-2. Configuration B on RT-2's sites is a separate registration, if RT-2 fails
  on the bed.
