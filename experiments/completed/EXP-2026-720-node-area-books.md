# EXP-2026-720: is SWMM's books error its node-area storage minus its conduit storage, surcharged or not?  (short proposal, T1)

Model / component: SWMM books reading (src/swmm.js SWMM.continuity)   Owner: Core cycle 10   Date: 2026-12-16
Status: Proposed   Champion: vendored wasm (no patch)   Flood type: shared (compound / tidal)
Seen so far: EXP-718's 44 m x 0.6 m pipe (6 fills + the surcharged base), EXP-719's P1-P3 (15 unsurcharged fills).

1. **Question.** EXP-719 fitted loss = 0.723 x wedge (level-pool integral minus L (a1 + a2) / 2). Reading the vendored
   source (dwflow.c findSurfArea, dynwave.c setNodeDepth) gives a mechanism with no fitted constant: SWMM moves each
   node's depth by dV / max(sum of link halves, MIN_SURFAREA), each half being (w_end + w_mid) L / 4 with getWidth
   (Sjoberg slot above 0.985 of full), so the water it conserves is S_node = sum over nodes of the integral of that
   area over the node's rise; it books only conduits, L (a1 + a2) / 2 with getArea (aFull + (y - yFull) w_slot(y)),
   and junctions as zero. Term: **nodeAreaM3 = S_node - booked**. Checked post hoc on the seen rows only: 719's 15
   fills, k = 1 (no fit), residuals <= 0.07 m3 (largest loss 3.35 m3); 718's surcharged base, 3.54 vs 3.43 m3 raw
   (EXP-701's shaft term misses that case by 0.40 m3). H1: the term holds, k = 1, on pipes, fills and a network it
   has not seen, surcharged included; then it replaces both the wedge fit and the shaft term as the explanation of
   SWMM's own floor. H2: the shaft term is enough for surcharge (|after shaft| <= 0.5 % at every surcharged fill).
   H3: neither.
2. **Unseen cases (fixed now).** All dead ends, no gate, no outfall link, SLOT, MIN_SURFAREA 1.2, junction max depth
   30 m, routing as EXP-719 (1 s, variable 0.75), steady fill at the upstream node then 1 h still.
   - P1, P2, P3 of 719 surcharged (never run so): 105 %, 120 %, 140 % of full volume (9 runs).
   - P4 80 m x 0.75 m, inverts 0.0 -> -0.8 m (steeper than any seen), Q 0.03: 20, 60, 95, 120, 150 % (5).
   - P5 flat 50 m x 0.6 m, 0.0 -> 0.0, Q 0.02: 30, 70, 120 % (3).
   - N1 two conduits in series J0-J1-J2, 40 m x 0.6 m each, inverts 0.0, -0.2, -0.4 m, Q 0.02: 50, 90, 130 % (3).
   - P4 at 150 % with MIN_SURFAREA 0.5 (1; sensitivity: the term must move with it).
3. **Prediction (H1).** Raw loss (raw % x inflow) against nodeAreaM3 with k = 1: R2 >= 0.95 over all 21 runs, and at
   >= 19 of 21 runs |loss - term| <= max(0.10 m3, 10 % of |loss|). The surcharged runs (P1-P3 at 105-140 %, P4 120/150,
   P5 120, N1 130) also beat EXP-701's shaft reading (median |residual| smaller). H2 kept instead if every
   surcharged run has |after shaft| <= 0.5 %.
4. **Pass line.** H1 kept -> EXP-721: a reading `nodeAreaM3` / `nodePct` in SWMM.continuity (reading only, existing
   fields identical, like EXP-717), tested on the coupled sandbox and the Edgemere windows; the sandbox's 1 % lines are
   re-read only by their owners' own amendments. Neither -> report and stop; the paired-control route (EXP-708 A11)
   goes on either way.
5. **Cost.** Seconds of cloud CPU, no GPU. Standing approval 12 Dec (T0-T2, CPU, DEV). The formula script
   (`benchmarks/core/exp720/nodearea.mjs`) is committed with this proposal, before any unseen run.

## Result (append only; 16 Dec 2026 ~20:25Z, cloud CPU 0.6 s; `benchmarks/core/exp720/run720.{mjs,jsonl}`, formula committed first in b5ba121)
**H1 kept (PASS). H2 fails.** 21 unseen runs (14 surcharged, heads up to 16 m; 7 not; a flat pipe; a 2-pipe network;
MIN_SURFAREA 0.5): raw loss = nodeAreaM3 with **k = 1, R2 0.9999**; **21 of 21** within max(0.10 m3, 10 %); the
largest residual is -0.09 m3 against a 17.1 m3 loss (P1 140 %). Surcharged runs: median |residual| **0.043 m3** with
the node-area term against **0.382 m3** with EXP-701's shaft reading (shaft-corrected errors run +2.2 to -14.0 %; H2
needed all within 0.5 %). The MIN_SURFAREA 0.5 run moves as the term says (8.27 vs 8.31 m3). The flat pipe and the
half-full network read ~0 (term 0.001-0.007 m3), as they should.
- Reading: on a still pool SWMM conserves water on its nodes' surface areas (link halves (w_end + w_mid) L / 4, the
  Sjoberg slot, the MIN_SURFAREA floor) and books it with the conduit end areas; every per-cent of its own
  continuity error in these tests is that difference. The 0.723 of EXP-719 was this term seen through the level-pool
  wedge; the shaft term of EXP-701 is right only where MIN_SURFAREA dominates the slot and over-reads near the crown
  and where the books carry the slot (its -2.4 % on EXP-718's base, its -5 to -14 % here).
- Limits: still water only (each node integrated as a level pool to its final head); circular pipes; dead ends with
  no outfall, storage or gate. The small negative bias (-0.01 to -0.09 m3 everywhere) is unexplained (likely the
  UP_DRY halves at the dry upper end while the pool first forms).
- Next: EXP-721 = the reading in SWMM.continuity (proposal first), scored on cases it has not seen with flow,
  outfalls and gates; EXP-708 A11 paired control.
