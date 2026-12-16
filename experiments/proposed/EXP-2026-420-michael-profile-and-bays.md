# EXP-2026-420: Michael outer wind profile, then bay resolution (DEV)  (short proposal, T2; next cycle)

Model / component: regional surge forcing and grid   Owner (thread): storm surge   Date: 16 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch: claude/project-thread-hjdn1w   Flood type: storm surge

1. **Question.** EXP-419: a 25 % larger Rmax lifts Apalachicola 0.36 m but the bays stay 0.3-0.5 m low. Is it the
   wind beyond Rmax (Holland B, which is set from Vmax and pressure in `prepareTrack`), or that 1 km cells cannot carry
   a narrow bay's peak (Apalachicola cell bed -1.0 m, 0.64 km from the gauge)?
2. **Prediction** (16 Dec, before any run). Arm a, B x0.85 (flatter outer profile, stronger wind at 2-4 Rmax): bays
   up 0.15-0.30 m, close to Rmax x1.25. Arm b, B x1.15: bays down 0.1-0.2. If arm a moves the bays as much as Rmax
   x1.25 did, size and shape are one input (the outer wind) and the next is the 1/192 deg panhandle grid (arm c).
3. **Test.** a and b: cloud CPU, 4 workers, ~18 min each (standing approval). c: 1/192 deg over the Michael box,
   ~8x cost (~2.5 h on 4 cores): needs a coordinator approval file first; or a cut box (-86.5..-84.0, 29.0..30.6)
   with edges from the 1 km run (needs a nesting hook: write it first, test bit-for-bit at 1/96).
4. **Pass line** (418's): core median <= 0.30 m, beats leave-one-out by >= 2 in, no core gauge > 0.60 m.
5. **Cost.** a+b ~37 min CPU. c ~2.5 h CPU (approval). No GPU.

## Result (append only, never edit the lines above)

## Amendment A1 (16 Dec 2026 23:50Z, before any run)
- B is scaled after `prepareTrack`, so Rmax stays as fitted at B x1. With Rmax and pressure drop fixed, Holland's
  peak gradient wind goes as sqrt(B): B x0.85 also lowers Vmax ~8 % (x1.15 raises it ~7 %). Arm a therefore trades
  core strength for outer wind; the prediction above stands (outer wind is what reached the bays in EXP-419).
- Arms a and b run now (this cycle) on the 418 R blend at Rmax x1; arm c stays proposed.
