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
