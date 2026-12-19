# Independent A4 review, EXP-2026-144 Red Clay A3 run (FLOOD-PHL-20261219-0007)
Fresh code: `review_a4.py` (numbers in `review_a4.json`). Read only review-data/ and run-extract.json. No gauge file, no level, no ground+depth.

**(i) Geometry: CONFIRMED.** Outlet line faces i 6..1844, j 1160..1193 (78-144 m north of the south edge). White Clay's 28 inflow
cells sit at i 1-2, j 1156-1169, straddling the line's west-end row; the line stops at i = 6, leaving a 10 m open gap (i 1-5) whose
run-max depth x speed sums to 82 m3/s (upper bound). Flood fill blocked by the line: all 28 White Clay cells reach the outlet
stage cells without crossing it. The line does not seal either end: a 494 m open gap at the east end (dry: 0 wet cells, 0 flow) and
the west gap; the "outlet side" region climbs both side bands to j ~470. So Red Clay is not forced to cross either; in this run the
east gap is dry, and any Red Clay bypass could only use the 10 m west gap (mixed water, cannot be split).

**(a)** Not re-checkable; taken as reported by check.mjs.
**(b) PASS.** inflow + initial - outflow - stored = -711 m3 = -0.0043 % of inflow (-0.0034 % of inflow + initial, the author's figure).
**(c) PASS.** Held edge i = 2115, j 493-1212 (720 cells). L at 6 m inside (i = 2112), stretch max x 100 m: 0.063 m3/s; per-cell
sum(max_dv x 2 m) 0.013; 0/2/10/20 m: 0.060-0.063. Limit 5.74 m3/s. Max speed 0.00046 m/s.
**(d) FAIL (as written).** South edge: 2,088 open cells, only 310 are outlet stage cells (the ones at/below 0.97 m; stage cells are
interleaved over i 334-1706). 889 of the other 1,778 are wet > 5 cm (max speed 2.1 m/s). North and west edges: 0 open cells. East:
720 open, all held, 204 wet. Cause: the outlet stage is the low part of the south edge, not the whole edge; the rule assumed edge =
outlet. With "sides closed" those cells should be reflective, so this is likely not an exit, but the files cannot prove the faces were shut.
**The 1,099 "side" cells** are not the held edge: 204 wet held + 889 wet non-stage south cells = 1,093 (>5 cm; 1,097 at >3 cm). The
A3 note "side 1,099 (the held east edge)" mislabels them.

**(v) Other.** 383 cells flagged wall (mask 0) carry run-max depth up to 5.5 m with zero speed, near the west (White Clay) and
north (Red Clay) entries: the exported mask's entry closures differ from what wrote the grids, or masked cells keep water. Unexplained.
Held cells: ground -0.14 to 9.0 m; per app comment, those above the level act as free outfalls (they carried ~0 here).
