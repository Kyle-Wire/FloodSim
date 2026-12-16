# EXP-2026-604 result: L1 had head at the rim (H-d dropped)

12 Dec 2026, THE-COW, CPU only, saved grids of the EXP-2026-601 L1 run (`2026-12-12_093216_L1-Edge-1-91-m-New-Canal-recor`,
engine bd3ef87, 816 x 776 cells at 1 m). No model run. Proposal and pass line:
`experiments/proposed/EXP-2026-604-l1-rim-head-readout.md`. Chart: `exp604-rim-first-wet.png`. Scripts and full numbers stay
on THE-COW in `sparc-scratch\slr-la\exp604\` (`rim_readout.py`, `rim_hold.py`, `rim-readout.json`).

**Verdict against the pass line: H-d is dropped.** The rim was wet by 2 h (median 0.10 h) and the water beside it stood at or
above 1.89 m from well before 6 h to the end. The prediction (H-d 60 %, rim wet after 6 h, canal below 1.90 m at 12 h) missed.

| | Asked | Read |
|---|---|---|
| a | First-wet time of rim crest cells at 1.861-1.870 m (89 cells) | median **0.10 h (6 min)**, 10th/90th percentile 0.06 / 0.21 h |
| b | Level on the lake side next to the rim at the end (12.1 h) | **1.910 m** (10th to 90th percentile 1.9098-1.9099, cells within 10 m) |
| b | Same at about 2 h and 6 h | no saved series there; bounded at **1.89 m or higher at both** (below) |
| c | Site point; where the box is fed | UTM 15N (742696.5, 3331651.5), ground 1.600 m, 53 m from 603's place centre, in the same hollow. The box is **not** fed at Belle Terre / I-10 |
| d | Still water in the hollow at 1.91 m, run grid | **20,338 m³** (603: 20,391, -0.3 %) over 46,713 m² (603: 46,466). Identification holds |

## How to read (a)
- The first-wet grid records the first time a cell is **deeper than 5 cm**. Under a still lake at 1.91 m these crests hold at
  most 4.9 cm, so the times come from the opening surge (the edge steps to 1.91 m on dry ground; level beside the rim peaked
  near 2.00 m). 86 of 89 cells crossed 5 cm; the other 3 were over 1 cm at some time. At the end the median crest depth is
  4.5 cm. First-wet times alone would therefore not show that the head lasted.
- The lowest crests at the east (603's way in) mostly never passed 5 cm: 2 of 9 crest cells did, at 22 min.

## Level at 2 h and 6 h
Cells of lower ground record when the level passes ground + 5 cm (first-wet) and ground + 15 cm (arrival), and how long it
stayed over ground + 15 cm. On the lake side within 10 m of the rim:
- Levels of 1.89-1.90 m were first reached at a median 5 min, and within 18 min beside every one of the three rim segments
  (1.885-1.905 m, 296 cells, all reached).
- The 44 cells that record 1.89-1.90 m were below it for at most **8.7 min in total** after first reaching it, over the whole
  run. So the level was at or above 1.89 m at 6 h, apart from minutes at most, and almost certainly at 2 h too: the dip
  after the surge is the likely place for those minutes, but the grids do not say when they fell.

## (c) H-f
- 603's entry (Belle Terre / I-10, UTM 740800, 3332944) is 1,488 m west and 904 m north of the run's box. The run instead
  holds 3,101 edge cells at 1.91 m on all four sides (north 801, south 762, west 766, east 776, corners counted twice). The
  nearest held cell is 170-299 m from the rim.
- So 603's feeding assumption was wrong for this run, but the hollow and site are the right ones. H-f does not explain L1.

## Difference from 603
On the run's grid the hollow joins the box's water at **1.858 m**, not 1.866 (same place, about 1 m from 603's point). Taken
literally, "joins at or above 1.866 m" leaves the site out, so the hollow was cut 5 mm below its own join level, as
`lip_profile.py` does. Rim: 378 faces, crests 1.853-1.901 m, median 1.861.

## What else the grids show (no conclusion drawn)
At 12 h the hollow holds 1,316 m³, 6 % of still water. The water is at lake level up to about 5 m behind the rim; the share
of hollow cells wet then falls from 95 % (0-2 m) to 47 % (5-10 m), 33 % (10-20 m) and 17 % (30-60 m). The shortfall therefore
arises behind the rim, not before it. That is consistent with H-e, but this readout does not test H-e: it cannot separate
infiltration from slow flow over the shallow field. Infiltration inside the hollow was not saved (box total 8,689 m³).
The proposal's next step stands: the infiltration-off CPU check.
