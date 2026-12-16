# EXP-2026-718: is the held-tide remainder SWMM's own surcharge books, with no gate at all?  (short proposal, T1)

Model / component: SWMM books (src/swmm.js reading terms; vendored SWMM 5.2.4)   Owner (thread): Core cycle 9
Date: 2026-12-16   Status: Proposed   Champion: vendored wasm (no patch)   Flood type: shared (compound / tidal)

1. **Question.** EXP-708 A9 and A10 leave the same ~0.37 m3 (+2.0 to +2.5 % after shaft water) on every held-tide K5/K9
   variant, whatever the tide (1.25-2.0 m), the scene (A or B) or the gate end's storage rule (A9 column, A10 capped).
   H1: it is SWMM's own bookkeeping of a surcharged pipe under SLOT, the same with no gate: the junction rises on
   MIN_SURFAREA when the slot halves are narrower than it and on the (booked) slot when wider, so EXP-701's shaft term
   (MIN_SURFAREA x rise over the crown, all of it unbooked) is only approximate. H2: it is still gate-specific (the
   patch's end node), and a gate-free system closes.
2. **Prediction.** K5's pipe alone (J0 invert -0.30 m, 44 m x 0.6 m to a dead-end junction J1 at -0.60 m, no outfall
   link; SLOT, MIN_SURFAREA 1.2; V1's logged J0 inflow, ~16 m3): H1 -> shaft-corrected error +1.5 to +3 % (0.25-0.45 m3);
   H2 -> |shaft-corrected| <= 0.5 %. Split (H1 only): with MIN_SURFAREA 0.1 the remainder moves (size and sign
   reported); with EXTRAN it differs; with the inflow held below the crown (8 m3) it is < 0.3 %.
3. **Test.** T1, `node benchmarks/core/exp718/run718.mjs` (vendored wasm, cloud CPU, seconds): raw, shaft-corrected,
   shaft start/end, J0 and J1 heads every 5 min; cases: base, MIN_SURFAREA 0.1, EXTRAN, 8 m3 only.
4. **Pass line (diagnosis).** H1 kept if the base case reads +1.5 to +3 % after shaft and the 8 m3 case < 0.3 %; then
   the held-tide remainder is a reading term (not a gate fault) and EXP-708's sandbox books line must be re-read against
   a gate-free control (a change to that line needs its own amendment before any rescoring). H2 kept if |base| <= 0.5 %.
   Neither = report and stop.
5. **Cost.** Seconds of CPU; no GPU. Standing approval 12 Dec (T0-T2, CPU, DEV). Cheaper than any more patch builds.
