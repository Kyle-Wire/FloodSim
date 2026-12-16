# EXP-2026-608: Is the LaPlace hollow fed through internal sills with only 1-2 cm of head?  (short proposal, T0)

Model / component: FloodSim, real terrain behind the LaPlace rim (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 3"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 12)
Champion commit: `main` ea6fae7 (no engine run)   Candidate: none   Flood type: sea-level rise

Background. 607 (written up beside this): on a smooth horizontal strip the champion advances a 5-9 cm sheet 360-570 m in
2 h, within 2-3 % of an independent zero-inertia reference. So flat ground by itself is not slow in the solver, and a
smooth field would fill the 20,391 m³ hollow in well under 2 h. 605 put only 341 m³ in. What limits it must be in the
real terrain: most likely the water reaches the field only over internal sills a hair below the lake (head ∝ q^(3/5)).

1. **Question.** For every hollow cell, what is its spill level, the lowest possible "highest point" on any 4-neighbour
   path from a held lake cell (priority flood on the 603 crop, lake 1.91 m)? How much of the still-water volume sits
   behind spill levels with head (1.91 − spill) < 1 cm, 1-2, 2-4, > 4 cm? Where are the controlling sills?
2. **Prediction.** ≥ 50 % of the still-water volume has head ≤ 2 cm (spill ≥ 1.89 m), behind a few sills near the rim.
3. **Test.** T0, `python3 benchmarks/slr/sandbox/sills.py` (numpy, no solver). Bucket: DEV (terrain only). Minutes.
4. **Pass line.** ≥ 50 % of the still volume at head ≤ 2 cm → the fill is sill-limited; next is a planted sill with 1-2 cm
   head and a long field behind, solver vs the zero-inertia reference with bed (EXP-609), which tests the solver's
   mm-film thresholds (hfront 1e-3) where the sills are. ≤ 20 % → sills are not it; micro-relief storage over the field
   is next (607's relief runs). Between → partial.
5. **Cost.** < 5 min CPU, 0 GPU. Standing approval (rule 12); proposal pushed before the run.

## Result (append only, never edit the lines above)
