# P10 step 5: rating-slope sandbox (CPU, written before any run, 11 Dec 2026)

Why: at the 10 DEV rivers the G3 rating (stage per doubling of flow) is ~2x too steep at CO, MN, NY and
0.4-0.7x too flat at AL, TN, CA (c2/ratingslope). Question: does the 2D solver itself bend the rating in a
channel with sloped banks and a floodplain, and does missing bank friction (F27) matter for narrow streams?

Scene: straight prismatic reach, 1 m cells, bed slope S. Trapezoidal channel, bottom width b, banks 2:1, bank
height 1.5 m, then 20 m flat floodplain each side, then walls. n channel 0.035 (G3), floodplain n_fp.
East edge held at the reference level; Q in at the west end. Flows = Qbf x {0.25, 0.5, 1, 2, 4},
Qbf = bankfull flow by reference A. Read: mean water level over the middle 30-60 % of the reach.

References (no import from src/):
- A, "2D strip": water level y with every 1 m column carrying (1/n) h^(5/3) S^(1/2) per metre (what 2D bed
  friction alone gives in uniform flow).
- B, "1D divided channel": channel R = A/P with bank perimeter, floodplains as wide strips (Manning, Chow ch. 6).

Grid: b in {3, 8, 20} m; S in {0.002, 0.01}; n_fp in {0.04, 0.12}.

Pass rules (one line each, fixed now):
1. Numerics: model stage per doubling within 10 % of reference A at every b, S, n_fp, and level within 0.05 m.
2. Physics lead: if the B/A slope ratio differs from 1 by > 20 % for b <= 8 m, bank friction is a candidate
   switch (wallFriction exists, F5); otherwise rating-slope misses at the DEV rivers are not solver physics
   and the next look is inputs (channel width and lidar geometry at the gauge).
