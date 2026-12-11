# Tidal sandbox: the tide up a street drain (answers fixed before the first run, 10 Dec 2026)

Why: Kyle's rule is research, compressor, sandbox, and only then long runs. `shoreOutfalls` went to a real-tide run
before any closed case; this is that case, written before the TSH2 rerun. CPU reference solver, production
`synthNetwork`, `.inp` writer, SWMM and `Coupler`. `node benchmarks/tidal/sandbox/run.mjs [--check]`.

Scene (2 m cells, 60 × 40): a bay (bed −1.0 m) along the south edge, a bulkhead crest at 1.80 m (3 cells), and behind
it a bowl: ground 0.90 m at the street end (the "sensor", 4 m behind the crest) rising 2 % in every direction. One
residential street runs inland from the street end. The water mask covers the bay and overlaps the first two crest
cells (as a 30 m land-cover pixel does). Tide held on the bay edge. No rain.

| Case | Street | Switch | Tide | Expected | Pass rule |
|---|---|---|---|---|---|
| T1 | leaves the area (edge outlet) | off | 1.46 m, 3 h | sensor dry: the crest (1.80) is above the tide and no pipe reaches the bay | depth < 0.01 m throughout |
| T2 | dead end inside | on | 1.46 m, 3 h | the bowl fills to the tide through the drain | level at the sensor 1.46 ± 0.03 m at 3 h |
| T3 | dead end inside | on | 1.46 m | pipes fill, no jolt | in the first 15 min no node head above tide + 0.05 m; SWMM continuity within 1 % |
| T4 | dead end inside | on | 0.70 m, 3 h | tide below the street (0.90): dry | depth < 0.01 m throughout |
| T5 | dead end inside | on | 1.46 m to 3 h, falls to 0.0 by 4 h, held to 7 h | the bowl drains back out the ungated outfall | depth < 0.03 m at 7 h |
| T6 | dead end inside | on | (network only) | the shore outfall sits on the lowest mask cell, in the bay, not on the crest | outfall cell ground < 0 m, one tide outfall, the street end keeps an inlet |
| D1 (no rule) | leaves the area | on | 1.46 m, 3 h | diagnostic: how far below the tide the bowl stands when an edge outlet also drains it (the Hamilton Beach effect) | reported only |

Reference for T2: still water. The bowl is connected to the bay only by the pipe; with no outflow elsewhere its level
must come to the bay level (hand answer, no solver output).

## Added 10 Dec 2026, 14:20Z, after the first run (T1 to T6 passed; D1 read: the bowl stays DRY)

D1 showed the Hamilton Beach effect in the small: with the switch on, the street-end drain brings the tide in, and the
street's other pipe, which leaves the area as an off-site outlet with unlimited capacity, carries it straight out. A
real sewer leaving a shoreline block ends in the same water, so it cannot discharge below the tide. Fix to test (part
of the same switch): with `shoreOutfalls` on, off-site outlets get the tide level as tailwater behind a flap gate
(no water comes in through them; they stop draining once the tide is above the pipe's head).

| Case | Street | Switch | Tide | Expected | Pass rule (written before the fix is run) |
|---|---|---|---|---|---|
| T7 | leaves the area | on | 1.46 m, 3 h | the bowl fills to the tide; nothing enters through the off-site outlet | level at the sensor 1.46 ± 0.05 m at 3 h; volume into the model through the off-site outlet 0 (flap) |
| T8 | leaves the area | on | 0.70 m, 3 h, with 0.05 m of water placed in the bowl at the start | a tide below the pipe does not stop the drain: the bowl empties through the pipes | sensor depth < 0.02 m at 3 h |
| T1 again | leaves the area | off | 1.46 m | unchanged: dry | depth < 0.01 m |

Note, 14:40Z, before any valid T7/T8 run: the first attempt at the "leaves the area" street built NO network (a
segment running straight from outside the area to a junction is dropped by `synthNetwork`: a builder fault, reported to
the drain owner), so T1 as first run was empty and D1/T7/T8 read nothing. The edge cases now use a trough (no cross
slope) with a cross street one cell behind the street end that leaves the area on both sides; its two low inlets
(ground 0.94 m) drain to off-site outlets. The trough holds about 940 m³ below the tide, so T7 runs 8 h and is read
at 8 h. Expected answers and tolerances are unchanged. T1 is rerun on this scene (it must have a network: checked).

## Added 10 Dec 2026, 22:40Z, after the TSH3 real runs (SWMM continuity -4 to -13 % with the switch on)

Lead, checked on SWMM alone before writing this (one dry junction, one pipe, a flap-gated outfall held at a stage, no
inflow for 3 h): SWMM reports 5 to 57 m3 "stored" with nothing in or out, about a third to a half of the outlet pipe.
The held stage above a shut gate is booked as water in the pipe. T8 already shows it (in 83, out 79, stored 10 m3,
error -7.06 %, two gated outlets); T7 hides it behind a large throughflow (-0.03 %).

Fix to test: a tide-gated outlet is given the tide only while the node upstream of it holds water (depth >= 0.01 m);
with a dry node upstream it is given its own invert (nothing to hold back, so no flow can change). First try, logged:
"the lower of the tide and the upstream head" left T8 at -6.68 %, because the outlet pipe slopes 0.5 m, so the
upstream head still stands above the outlet's invert; and matching depths instead would let water out under the tide.

| Case | Scene | Expected | Pass rule (written before the fix is run) |
|---|---|---|---|
| T9 | T8 and T7 rerun with the fix | SWMM's books close; depths as before | T8 continuity within 1 % (was -7.06 %) and sensor depth < 0.02 m at 3 h; T7 continuity within 1 %, level 1.46 +- 0.05 m at 8 h, 0 m3 in through the off-site outlets, and no more than 1 m3 more OUT through them than before the fix (15.1 m3 to the network in total before) |

T9 result, 22:25Z: phantom storage gone (T8 stored 10 to 3 m3, the real volume of the two flooded pipes; outlet pipes
depth 0.25 to 0.00). T8 continuity -7.06 to +1.92 %: FAILS the 1 % rule as written (1.6 m3 of 83 unaccounted; T4, which
has no gate at all, shows +0.8 m3 of 7 the same way, so the rest is on the shore-outfall side). T7 passes (-0.03 %,
1.459 m, 0 m3 in, 0 m3 out). Real runs: the phantom estimate matches the gap to within 2 m3 at Beach 84
(pathcheck/sh3faults.json).

## Added 10 Dec 2026, 22:50Z: the start-up surge (S cases, `surge.mjs`, SWMM alone)

Real runs: 12 Hamilton nodes stand 0.37 to 0.96 m above the tide of the moment at 786 to 892 s (sh3faults.json). T3
cannot see it: its network is two pipes. Reproduced on SWMM alone before writing this: a 720 m dead-end chain (12
pipes of 60 m, 0.45 m, 0.1 % slope, FloodSim's routing options), empty, outfall raised to 1.15 m over 900 s: the far
end peaks at 1.535 m, 0.385 m above the tide. A 3600 s ramp gives 0.065 m; no ramp 0.385 m.

Fix to test: `toINP` option `hotStage`: junctions of a network that ends in an open tidal outfall start filled to the
starting tide (capped at the rim), and the stage is not ramped.

| Case | Scene | Expected | Pass rule (written before the fix is run) |
|---|---|---|---|
| S1 | the chain, empty, 900 s ramp (the run as it was) | the fault | peak above the tide > 0.30 m (shows the case can see it) |
| S2 | the chain written by `toINP` with `hotStage` 1.15, no ramp | still water stays still | peak head <= tide + 0.05 m in 2 h; far-end head 1.15 +- 0.02 m at 2 h |
| S3 | the chain plus a branch behind a tide-gated outlet | the gated branch starts empty | every node of the gated branch has InitDepth 0 in the .inp |
| T2, T5, T7, T8 again with hotStage and no ramp | as before | same pass rules as before, T3 jolt rule included |

Result, 23:10Z (`results/20261210T2243Z.json`, `surge.mjs`): S1 0.385 m (the fault shows), S2 0.042 m and 1.152 m at
2 h, S3 and off = identical pass. Whole sandbox with both fixes: every check passes. With the pipes starting full
T8's continuity is -0.62 % (the +1.92 % was the empty pipes filling), T3's is 0 %, T7 -0.16 %, 1.459 m. `RAMP=1`
reruns the cases as they were (empty pipes, 900 s ramp).

## Added 11 Dec 2026, 15:30Z: rise-then-fall at the water-level edge (`risefall.mjs`, CPU solver alone)

Why: an outside code review suggested the water-level ghost update is skipped when the stage drops below the bed and
may leave stale water. Read of the code first: `_fillGhost` refills every ghost from its edge cell (wall or outflow)
on every call and only then overrides it with the stage where the stage stands above the bed, so the ghost is never
stale; the GPU kernel has the same order. Case: 1 % beach above a flat shelf at 0 m, tide 0.5 to 1.0 m in 1 h, down
to -0.5 m (below the shelf) by 3 h, held to 5 h; both `wall` and `outflow` on the stage side.
Result (not a pass/fail gate, no answer was fixed first): the beach follows the tide up and down (2,360 m3 at high
water, level 1.000 m at 60 m inland), and drains to 4.4 m3 (wall) / 4.1 m3 (outflow): a 1 cm film left on the flat
shelf once the stage is below its bed. So the claim holds only as a 0.4 in residual on edge cells that sit above low
tide; it cannot move a peak-depth score. GPU parity for this case is not run yet.

## Added 11 Dec 2026, 11:45Z, by the street ponding thread, before the cases are run: a mapped (city) outfall

Linden Pl, 11 Dec 2026: with the city's own basins and outfalls loaded, a mapped outfall drained 2,535 m3 freely with
its pipe below the water it empties into. The builder makes the street node within 50 m of a mapped outfall a free
outfall, and the shore test looks only at that node, which can stand well inland. Fix to test (part of the same
`shoreOutfalls` switch): the mapped point itself is tested; if open water lies within the shore distance of it, the
nearest street node's outfall goes to that water and feels its level.

Scene: T2's (dead end inside, bowl behind the bulkhead), shore distance cut to 4 m so the street end (8 m from the
water mask) is NOT a shore outfall by itself, and one mapped outfall placed in the bay 12 m from the street end.

| Case | Mapped outfall | Switch | Tide | Expected | Pass rule (written before the run) |
|---|---|---|---|---|---|
| M0 | in the bay | off | 1.46 m, 3 h | today's behaviour: a free outfall, the tide never enters, the bowl stays dry | depth < 0.01 m throughout; no tide outfall |
| M1 | in the bay | on | 1.46 m, 3 h | the bowl fills to the tide through the mapped outfall, as in T2 | level at the sensor 1.46 +/- 0.03 m at 3 h; one tide outfall with ground < 0 m; SWMM continuity within 1 % |
| M2 | none | on | 1.46 m, 3 h | control: with the 4 m shore distance and no mapped outfall the street has no outfall at all | no network, dry |

Reference for M1: still water, as T2 (hand answer).
