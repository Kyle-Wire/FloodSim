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
