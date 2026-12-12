# EXP-2026-605: Does the real LaPlace hollow fill behind a held rim on the CPU reference, with and without infiltration?  (short proposal, T2)

Model / component: FloodSim, surface solver on real terrain behind a spill (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 2"   Date: 12 Dec 2026   Status: Proposed
Champion commit: `main` ea6fae7 solver (CPU reference)   Candidate: none   Flood type: sea-level rise

Background. 604: in L1 the rim had full head (water at 1.89-1.91 m beside it from ~20 min on), yet the hollow held 6 %
of its still water (1,316 of 20,338 m³) at 12 h, and the wet share fell from 95 % just behind the rim to 17 % at 30-60 m.
603's arithmetic says the rim can pass ~0.4-0.7 m³/s (fill in ~8-14 h). H-e has two halves that this test separates:
- H-e1 infiltration: the trickle across the flat field (1.75-1.82 m, ~130 m to the pond) soaks in before it reaches the pond
  (L1 lost 8,689 m³ to infiltration box-wide; the hollow is ~1/9 of the wet box, so ~1,000 m³ is of the same size as what it held).
- H-e2 slow shallow flow: the solver moves a 1-5 cm sheet across rough flat ground much slower than it should.

1. **Question.** On the real 1 m terrain of the hollow (3DEP 2021, the 603 crop, 465 x 476 cells), with every cell that
   was lake water before the lip level held at 1.91 m and no infiltration, how full is the hollow after 12 h? Then the same
   with a uniform 1.8 mm/h loss (L1's box-wide average: 8,689 m³ over ~0.4 km² in 12 h).
2. **Prediction.** (A) infiltration off: 40-70 % of still water at 12 h. (B) 1.8 mm/h: 20-40 %. If A is near L1's 6 %,
   H-e2 (solver) is the gap; if A is high and B is near 6 %, H-e1 (infiltration) is.
3. **Test.** T2, `node benchmarks/slr/sandbox/hollow.mjs` (new): CPUSolver fp64, production thresholds (hdry 1e-5,
   hfront 1e-3, dtDry 2), Manning 0.035 everywhere (assumption: L1 used NLCD values, not in the cloud), held lake by
   setting depth in the held cells each step (a sandbox boundary, not the production stage edge; the injected volume is
   booked). Walls at the crop edge. Bucket: DEV (terrain only). Reported: fill fraction every hour, wet share by distance
   behind the rim, books. Sensitivity (reported, not judged): n 0.05.
4. **Pass line.** Decision rule, fixed now: A ≥ 50 % at 12 h → the solver fills the real hollow, H-e2 dropped; then B ≤ 15 %
   → infiltration explains L1 (H-e1), B > 30 % → neither alone does. A ≤ 15 % → H-e2 stands: the solver's shallow flow behind
   the rim is the gap, a finding for Core. 15-50 % → partial, reported as such.
5. **Cost.** Cloud CPU, estimate 30-90 min per 12 h case (timed on a 10 min run first). 0 GPU. Cheaper option considered:
   another readout of L1 (cannot separate the two halves: infiltration inside the hollow was not saved).

## Result (append only, never edit the lines above)
