# EXP-2026-604: Did L1 ever have head at the LaPlace rim?  (short proposal, T0 readout of saved outputs)

Model / component: FloodSim, tide-on-land fill (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 2"   Date: 12 Dec 2026   Status: Proposed
Champion commit: L1 ran at bd3ef87 (EXP-2026-601)   Candidate: none   Flood type: sea-level rise

Background. EXP-2026-603: the site hollow's rim is 355 faces at 1.861-1.909 m (lowest 1.866) with gentle approaches.
Physics allows ~0.4-0.7 m³/s into the hollow with the lake at 1.91 m on the rim; L1 filled at ~0.03 m³/s. FLD-E6 (~4 %)
and rim friction cannot explain a 10-20× gap. Competing explanations:
- H-d (no head): the lake side of the rim is the ring's canals and streets, filled from the box edge. If their level near
  the rim stayed under ~1.87 m for most of the 12 h, the rim passed little whatever its shape.
- H-e (head there, flow lost): the rim was overtopped early, but the inflow spread over the flat field at 1.75-1.82 m and
  went into infiltration (8.7k m³ box-wide) before reaching the pond.
- H-f (wrong hollow/site): the L1 site point is elsewhere, or the run's box seeds a different way in (603 assumed the
  Belle Terre entry and the place centre).

1. **Question.** When did L1's water first reach the rim cells (crest 1.861-1.87 m) and what was the canal level next to
   the rim at 12 h? Kills H-d if the rim was wet within the first 2 h with the canal at ≥ 1.89 m by 6 h.
2. **Prediction.** H-d: the canal cells beside the rim first got wet early (they are low, 0.8-1.6 m), but the rim's
   crest cells got wet late (after 6 h) and the canal level beside the rim at 12 h is below 1.90 m. I give H-d 60 %,
   H-e 25 %, H-f 15 %.
3. **Test.** T0, saved L1 outputs on THE-COW only (sparc-scratch\slr-la\drainsoff\, first-wet times, final depth, max
   depth), with this thread's rim mask (benchmarks/slr/results/lip-profile-crop.npz plus the UTM grid of the run).
   Also checks H-f: the run's site point and box edge seeds against 603's. No run. Bucket: DEV.
4. **Pass line.** H-d stands if the median first-wet time of the rim crest cells is later than 6 h, or the final water
   level in the canal cells adjacent to the rim is below 1.89 m. H-d is dropped if the rim was wet by 2 h and the canal
   held ≥ 1.89 m from 6 h on: then H-e or H-f is next (infiltration-off CPU check or the site check).
5. **Cost.** About 15 minutes of THE-COW CPU through a Remote Control session, 0 GPU. Also closes EXP-2026-601 in exp.py
   (the loose end), if THE-COW's permission check allows it.

## Result (append only, never edit the lines above)
12 Dec 2026, ~3:05 PM ET, THE-COW (Remote Control, CPU, saved L1 grids only, no run). Full readout:
`benchmarks/slr/results/exp604-rim-readout.md`, chart `exp604-rim-first-wet.png` (commit fc38b41).
(a) rim crest first-wet median 0.10 h (10/90 %: 0.06/0.21 h; 5 cm threshold, so this is the opening surge);
(b) level beside the rim 1.910 m at 12 h, at or above 1.89 m from ~20 min on, under it for at most 8.7 min in total;
(c) site UTM (742696.5, 3331651.5), ground 1.600 m, same hollow; the box is fed on all four edges (3,101 cells), not at
Belle Terre (603's assumption wrong for this run, harmless); (d) still water 20,338 m³ (603: 20,391), identification holds.
**Verdict: H-d dropped** (rim wet by 2 h, head held from 6 h on). My 60 % on H-d missed. At 12 h the hollow held 1,316 m³
(6 %); the wet share falls from 95 % just behind the rim to 17 % at 30-60 m: the shortfall arises on the flat field behind
the rim (H-e: infiltration or slow shallow flow). EXP-2026-601 closed in exp.py on THE-COW in the same session.
