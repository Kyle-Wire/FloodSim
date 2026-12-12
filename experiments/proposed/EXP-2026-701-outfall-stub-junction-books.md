# EXP-2026-701: where the outfall stub's fixed ~2 m³ loss goes (FLD-E5)  (short proposal, T2)

Model / component: FloodSim / SWMM network written by toINP (shared)   Owner (thread): Core ("Fix shared FloodSim solver faults")   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate branch: claude/core-outfall-books-* (from compound's eyuo30 94c4474, PR 73)   Flood type: Core (from Compound EXP-501..504)

1. **Question.** With `outfallStub` 2 m, the near-still sandbox cases lose a fixed ~2 m³ in SWMM's own routing
   continuity (K1 +3.8 %, K5/K9 +13.3 %), while the moving-tide cases are fixed. Where does that volume go?
   H-J1: SWMM books a junction's stored volume as zero (node.c `node_getVolume`: a junction's fullVolume is 0), yet
   dynwave moves its depth with MIN_SURFAREA; water that sits in the new stub junction is never booked. H-J2: it is the
   surcharge method (SLOT) at the always-submerged junction. H-J3: something else at the stub (its offsets, rim).
2. **Prediction (before running).** H-J1: the K5 miss scales with MIN_SURFAREA, roughly linearly (×0.1 area →
   miss under 2 %; ×10 → far over), and equals the area times the stub junction's depth change, summed over junctions,
   within 30 %. H-J2 if EXTRAN moves the miss by more than half while the area does not. Fix if H-J1 holds: write the
   stub node as a STORAGE unit with a constant plan area equal to MIN_SURFAREA, so SWMM books its volume; predicted
   K1, K5, K9 within 1 % and S3, K7, K14 still passing.
3. **Test.** T2, CPU, compound sandbox (`benchmarks/compound/run.mjs --cases K1,K5 --rules local`, `sheet.mjs --cases S3`)
   with `COMPOUND_STUB=2` and MIN_SURFAREA 0.12 / 1.2 / 12 via `COMPOUND_ROUTING`, plus SURCHARGE EXTRAN. Then the fix
   variant on all 14 cases × 2 rules and the sea-level EXP-600 repro. Synthetic DEV cases only.
4. **Pass line.** The fix variant: every K-case's SWMM continuity within 1 % where it was before the stub or better, S3
   within 0.1 %, street levels unchanged to the mm, and option off = byte-identical .inp. Drop the storage-node idea if
   K5 stays over 1 %.
5. **Cost.** CPU only, about 1 h in the cloud. 0 GPU. Standing approval 11 Dec (coordinator) for CPU T0-T2 under 1 h.

## Result (append only, never edit the lines above)
