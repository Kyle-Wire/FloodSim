# EXP-2026-717: book SWMM's start-state jump (startJumpM3) beside the shaft and edge-half terms  (short proposal, T1)

Model / component: SWMM books reading (src/swmm.js open / continuity)   Owner (thread): Core cycle 6
Date: 2026-12-16   Status: Proposed   Flood type: shared (tidal, compound, surge, sea level)
Disclosure: written after EXP-716 (which found the term) and before the term is built or scored.
Approval: standing approval 12 Dec (T1, CPU, < 1 h, DEV).

1. **Question.** EXP-716: with startStage, 41.0 m3 of A3's ~52 m3 fully corrected residual is the first routing step,
   where dynwave stores each conduit as (a1 + a2)/2 x L with the slot area above the crown, while SWMM's Initial Stored
   Volume held a(ybar) x L at the capped average end depth. Can a reading-only term computed at open from the start
   depths close it, without changing SWMM or any flow?
2. **Candidate.** In `SWMM.open`, after `swmm_start`: per conduit, y1/y2 = start node depth minus the end offset
   (>= 0), barrels from [XSECTIONS], startJump = L x barrels x [ (A_s(y1) + A_s(y2))/2 - A(min(mean(clip y1, clip y2),
   yFull)) ], A_s = full area + (y - yFull) x Sjoberg slot width above the crown (SLOT runs, closed sections), the
   EXP-702 shapes (CIRCULAR, RECT_CLOSED; others 0 and counted). `SWMM.continuity` reports `startJumpM3` and
   `bookedPct` = fullyCorrectedPct + 100 x startJump / (inflow + initial storage). Existing fields unchanged: no
   reported number moves; nothing in the model moves.
3. **Prediction.** A3 S: startJumpM3 = 41 +- 4 m3 (native 41.0); bookedPct -0.3 +- 0.3 % (fully -1.51). A3 H:
   bookedPct -0.1 +- 0.3 % (fully -1.27). A3 R (no startStage): startJump small (< 60 m3; the outfalls sit at ~0 at
   open), bookedPct still about -10 % (startStage is the fix for R, not this term). EXTRAN copy of A3 S: startJump
   15 +- 3 m3 (native 15.3).
4. **Test.** benchmarks/tidal/c4/exp312/run312.mjs (R, S, H) and an EXTRAN copy, unit check on a two-pipe network
   (one pipe starting surcharged, one circular pipe with unequal end depths: term equals the native first-step jump
   computed by hand); `npm test`.
5. **Pass line.** (a) S and EXTRAN-S startJump within 10 % of the native first-step jump; (b) S and H bookedPct within
   +-1 %; (c) every existing field identical before/after (byte-identical JSON minus the two new keys) on run312 and the
   SWMM suite; (d) npm test passes. Miss = FAIL as written; the term is then not used for any line.
6. **Cost.** Minutes of CPU. Owners decide whether their ±1 % lines read bookedPct (a line change is theirs, dated).

## Result (append only, never edit the lines above)
16 Dec 2026 ~18:30Z, cloud CPU. **PASS on (a)-(d).** `src/swmm.js` (`startJump`, `slotArea`; `SWMM.continuity` adds
`startJumpM3` and `bookedPct`), `tests/run-swmm-tests.mjs` (2 new checks), outputs
`benchmarks/tidal/c4/exp312/exp312-717*.json`.
- (a) PASS. A3 S startJump 41.02 m3 (native first-step jump 41.0, EXP-716); EXTRAN copy 15.27 (native 15.3).
- (b) PASS. bookedPct: S **-0.31 %** (fully corrected -1.51), H **-0.08 %** (-1.27), EXTRAN S +0.17 %. R (no startStage)
  startJump 8.4 m3, bookedPct -11.05 %: the term does not stand in for startStage, as predicted.
- (c) PASS. run312 JSON identical to the pre-717 file except the two new keys in each books block; the EXP-713 "off =
  plain open" check still byte-identical.
- (d) PASS. `npm test`: all 65 suites pass. New checks: by-hand start jump on a surcharged + part-full circular pipe
  (exact to 1e-9 m3; EXTRAN differs by exactly the slot area); a still pool 0.4 m over a 2-barrel crown, where nothing
  moves, books SWMM -3.157 %, fully corrected -3.157 %, bookedPct -0.001 %.
- Use: a reading term only, no flow or depth changes. Tidal's EXP-312 line and compound's books lines may read
  bookedPct with a dated amendment of their own; the H run still carries the held rule's sea-water deletion inside its
  outlet-end term (EXP-713 A2), so H's -0.08 % is a books close, not a physics pass.
