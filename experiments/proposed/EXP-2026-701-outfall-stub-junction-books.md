# EXP-2026-701: where the outfall stub's fixed ~2 m³ loss goes (FLD-E5)  (short proposal, T2)

Model / component: FloodSim / SWMM network written by toINP (shared)   Owner (thread): Core ("Fix shared FloodSim solver faults")   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate branch: claude/core-outfall-books-12120149 (from compound's eyuo30 94c4474, PR 73)   Flood type: Core (from Compound EXP-501..504)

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
**12 Dec 2026 ~02:40Z, CPU, rule 'local', stub 2 m (part 1).**
- MIN_SURFAREA on K5: 0.12 m² → +1.68 %, 1.2 → +13.29 %, 12 → +67.6 % (K1: 2.87 / 3.8 / 6.59 %). The loss follows the
  node area: H-J1 holds in its broad form. H-J2 (EXTRAN) not testable: toINP refuses EXTRAN with two-way exchange (F18).
- Storage-node stub (`outfallStubNode: 'storage'`): K5 +9.54 %, K9 +9.6 %, K1 +2.57 %. **Fails line 4**; that idea drops.
- Why (report tables, K5): SWMM 5.1.013+ leaves water held at MIN_SURFAREA out of stored volume (massbal.c change log),
  and with SLOT every surcharged node stores its rise above the crown at MIN_SURFAREA (dynwave.c setNodeDepth). In K5
  both J0 (0.90 m above crown) and the stub node (1.20 m) surcharge: 1.2 × 2.09 = 2.5 m³ against the 2.0 m³ miss.
  So it is not only the stub node, and the water is not lost: it stands in the manhole shafts, unbooked.
- Also found: without the stub, K5 is **not** a pass. Its routed volume is under the A1 floor (4 m³ in, 13 m³ stored,
  −202 %), so the check is skipped: 9 m³ of tide water appear behind a shut gate (the outfall half-fill). The stub
  makes the case scorable; it did not break a passing book.

**Amendment A1 (12 Dec ~02:45Z, written after part 1, before part 2).** New candidate: a book correction, not a model
change. The books add the shaft storage SWMM leaves out: at each junction, MIN_SURFAREA × (depth above its crown), end
minus start (crowns from the .inp: highest conduit top at the node). Prediction: with the 2 m stub, K1, K5 and K9 come
within 1 % after the correction; S3, K7, K14 stay within 1 % (they move by under 0.5 point); the street is untouched
(the correction changes no water). Pass line for part 2: all 14 K-cases × rule 'local' with the stub have a corrected
continuity within 1 % where scored; drop the correction if K5 stays over 1 %.

**Part 2 result (A1), 12 Dec ~03:10Z.** `benchmarks/compound/results/exp701-a1-stub2.printed.txt` (the merged JSON was
lost to a second merge; printed lines kept). Unit check (tests/run-swmm-tests.mjs): a dead-end pipe with no outfall
stage, SWMM +62.28 % → **+0.05 %** with the shaft water: the correction is exact where nothing is imposed. Sandbox with
the 2 m stub: K3, K6, K8, K10, K11, K12 all move to within 0.06 % of zero (from +0.1 to +0.29 %); K7, K13, K14 unchanged
(no shaft water). **K1 −1.8 %, K5 and K9 −3.45 %: A1's pass line is not met.** The sign flipped: what is left is the
known outfall half-fill (compound B5, negative), now the stub's own 1 m half. Both effects are now named and measured.

**Amendment A2 (written after part 2, before part 3).** The half-fill scales with the length of the pipe that touches
the outfall. Prediction: a 0.5 m stub with lengthening off (SWMM would otherwise stretch it back to ~2.4 m) cuts K5's
corrected error to about a quarter, −0.9 % (±0.4), K1 to about −0.5 %, at the cost of a shorter SWMM step. Pass line
for part 3: K1, K5, K9 corrected within 1 % with no other case leaving 1 %, and the run taking under twice the time.

**Part 3 result (A2), 12 Dec ~03:20Z, stub 0.5 m, lengthening off, shaft correction on.** K5 −1.88 %, K9 −1.91 %
(from −3.45: halved, not quartered), **K1 −3.95 %** (from −1.81: worse; its raw SWMM figure is −0.29 %). Run time
unchanged. **A2 fails its pass line.** K1 does not follow the half-fill scaling, so the outfall-end error is not one
simple term: on an open tidal outfall the tide's own flow through the outfall pipe and the shafts it fills are booked
differently from water that came down from the street, and the correction should not be applied blind there.

**Verdict.** Kept, behind a switch: the shaft-water correction as a *reporting* term (`SWMM.continuity(rpt, swmm.shaft)`,
off unless asked; the app and every existing caller unchanged). It is exact on a network with no imposed outfall stage
(unit test) and takes six sandbox cases from +0.1-0.3 % to within 0.06 %. Not kept: the storage-node stub, the
0.5 m stub. `outfallStub` stays off and unfit for runs. Still open (FLD-E5b, Core): the outfall-end books where a stage
is imposed (K1, K5, K9 with any stub; K5 without one has 9 m³ of tide behind a shut gate and is only unscored).
Next most informative step: a T2 ledger at the outfall node on K1 alone (SWMM outfall flow integrated vs. the change in
the last conduit's volume, per step), to split booked backflow from the boundary half-fill.
