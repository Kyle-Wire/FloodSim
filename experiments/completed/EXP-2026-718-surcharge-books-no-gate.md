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

## Result (append only; 16 Dec 2026 ~20:35Z, cloud CPU seconds; `benchmarks/core/exp718/run718.{mjs,jsonl}`)
**Neither hypothesis as written; report and stop. A gate-free pipe misses the 1 % line by itself.**
- base (16.3 m3, no gate, two shafts): raw +21.0 %, after shaft **-2.43 %** (the shaft term over-reads by ~0.4 m3).
  Caveat: with no surface to take water back, J0 climbs to 1.72 m, not V1's 1.196 m, so it is not head-matched.
- below8 (8 m3, never surcharged): **+1.55 %** (H1 wanted < 0.3 %). MIN_SURFAREA 0.1: shaft -11.1 % (head 12 m,
  stiff). EXTRAN: J0 at its rim (29.4 m), -431 % after shaft; not a usable control.
- Post hoc, not scored (`posthoc718.mjs`, `wedge718.mjs`): the unsurcharged error does not move with the routing step
  (1 s vs 0.25 s fixed: +1.552 both) or MIN_SURFAREA (+1.505); it changes with the fill and sign: 2 m3 -13.9 %,
  4 m3 -4.5 %, 6 m3 0.0 %, 8 m3 +1.55 %, 10 m3 +3.7 %, 12 m3 +4.4 %. A hand formula tracks it: SWMM books a conduit as
  L (a1 + a2) / 2 from its end depths, but a level pool in a sloped pipe holds the integral of a(y(x)); that gap
  ("wedge") is -0.38, -0.24, -0.02, +0.18, +0.56, +0.70 m3 against losses of -0.28, -0.18, 0.00, +0.12, +0.37, +0.53 m3
  (same sign every time, loss ~0.75 x wedge). So on this 44 m x 0.6 m pipe SWMM's own books swing by several per cent
  with no gate and no surcharge; the held-tide sandbox's 1 % line is below the control's floor.
- Reading: EXP-708's held-tide remainder (~0.37 m3) cannot be pinned on the gate from absolute books on this pipe.
  Next: EXP-719 (wedge reading term, scored on an unseen pipe) and EXP-708 A11 (held-tide gated cases scored as a
  paired difference against the same coupled scene with a dead-end junction in place of the gated outfall), each with
  its own proposal first.
