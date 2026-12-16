# EXP-2026-721: the node-area term as a reading in SWMM.continuity, on runs with flow, outfalls and gates  (short proposal, T2)

Model / component: src/swmm.js SWMM.continuity (reading only)   Owner: Core cycle 10   Date: 2026-12-16
Status: Proposed   Champion: main + vendored wasm   Flood type: shared (every owner that reads SWMM books)
Seen: EXP-720 (still dead-end pipes, k = 1); the compound sandbox scene through EXP-708 A11 (K5/K9 held-tide variants on
the A10 build; first pair read before this proposal: gated and twin residuals -0.10 / -0.11 m3).

1. **Question.** Does EXP-720's term, computed from the .inp and the node depths at start and end, explain SWMM's own
   books on whole runs that have flow, outfalls, tide gates and rain, better than the shaft reading (EXP-701) and
   bookedPct (EXP-717)? H1 yes; H2 it holds only on still pools (EXP-720's limit), so it stays a sandbox diagnostic.
2. **Build (reading only, no flow or depth change; every existing field identical).** `nodeArea(inp, depthOf)` in
   src/swmm.js: every [JUNCTIONS] node integrated from its invert to its head as a level pool, area
   max(sum of conduit halves (w_end + w_mid) modLength / 4 x barrels, MIN_SURFAREA), w from SWMM's getWidth (Sjoberg
   slot under SLOT), minus each conduit end's booked half L / 2 x getA x barrels; outfall and storage ends left out
   (EXP-702's edge term covers outfall halves); CIRCULAR and RECT_CLOSED only, others skipped and counted; modLength
   from SWMM's lengthening rule (conduit_getLengthFactor). Read at open and at finish. New fields: nodeAreaStartM3,
   nodeAreaEndM3, nodeSkipped, nodePct = err - 100 (dNode - dEdge - startJump) / inflows (bookedPct with the shaft
   term replaced by the node-area term).
3. **Test.** (a) Identity: npm test passes and the SWMM suite's existing fields are unchanged. (b) Scored: the compound
   sandbox K1-K14 on the vendored wasm, both outfall rules (`COMPOUND_SHAFT=1 node benchmarks/compound/run.mjs`, 26 runs,
   none read by this term). (c) Reported, not scored: tidal A3 SWMM-alone (`benchmarks/core/exp713/a3-swmm-alone.inp`).
4. **Prediction and pass line (fixed now).** H1 kept if |nodePct| <= 1 % on >= 24 of the 26 K runs AND the median
   |nodePct| is below the median |bookedPct| (|correctedPct| where bookedPct is absent). H2 if either fails. A pass
   makes nodePct a reading owners MAY name in their own amendments (no owner line changes here; EXP-717's rule).
5. **Cost.** Cloud CPU ~20 min; no GPU. Standing approval 12 Dec (T0-T2, CPU, DEV).

## Result (append only; 16 Dec 2026 ~21:25Z, cloud CPU ~60 min; `benchmarks/core/exp721/k721.{mjs,json}`, `out/`)
**FAIL as written (H2 by the line): |nodePct| <= 1 % on 15 of 28 runs** (14 cases x 2 rules; the proposal said 26, a
miscount; 24/26 was the bar). The median criterion holds (|nodePct| 0.33 % vs |bookedPct| 0.40 %, 25 scorable runs),
and on no run is |nodePct| larger than |bookedPct| by more than 0.001 pt.
- Identity: npm test 65/65 with the reading in src/swmm.js; existing fields unchanged; three new SWMM tests pass
  (still surcharged pool: loss 3.130 vs term 3.151 m3; slot width; empty network).
- Where it closes: every ungated still-ending run (K2, K3, K6, K8/K10/K11 local, K12, K13: |nodePct| 0.005-0.33 %).
- The 13 misses are not this term's to close, and the proposal should have seen that: 3 have no SWMM inflow (K4 both
  rules, K11 stage: the % is undefined); K1/K8 stage (-7.1 %), K1 local (-3.3 %) and K5/K9 local (-54 to -60 %) are the vendored tide-start and shut-gate faults EXP-713/708 work on;
  K7 and K14 (-1.17 %) are the falling-tide gate that A8's patch fixes (-0.04 %). The test set ran the vendored build
  with the old start, so it mixed the reading with those faults.
- Reading: nodePct is a correct, never-worse reading of SWMM's own storage floor; it cannot stand in for the gate and
  start fixes. Next (A1, proposal first): score it on the candidate configuration (A10 build + gatedDry start +
  gateFlow), where those faults are already fixed, on the K set with inflow.
