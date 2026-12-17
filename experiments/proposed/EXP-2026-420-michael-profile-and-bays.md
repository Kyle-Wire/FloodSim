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
Arms a and b, 17 Dec 2026 ~00:35Z; cloud CPU 4 cores, branch claude/project-thread-hjdn1w; blend R, Rmax as fitted.

| run | Cedar Key | Apalachicola | Panama City | PC Beach | median | gain vs leave-one-out (0.587) |
|---|---|---|---|---|---|---|
| B x0.85 | +0.07 | -0.51 | -0.54 | -0.38 | 0.446 | 0.141 |
| B x1 (418 R) | +0.06 | -0.67 | -0.61 | -0.41 | 0.510 | 0.077 |
| B x1.15 | +0.04 | -0.84 | -0.69 | -0.42 | 0.556 | 0.031 |
| (419 Rmax x1.25) | +0.06 | -0.31 | -0.48 | -0.37 | 0.343 | 0.244 |

**Arms a, b: FAIL** (best 0.446). Predictions: a, bays up 0.15-0.30: Apalachicola +0.16 HELD, Panama City +0.07
MISSED. b, bays down 0.10-0.20: Apalachicola -0.17 HELD, Panama City -0.08 MISSED. "As much as Rmax x1.25": NO,
about half (B x0.85 also weakens the core ~8 %).

What it shows: the outer wind at 2-4 Rmax drives Apalachicola in both tests (size and shape move it the same way);
Panama City barely moves with shape. Stacking tuned inputs to reach 0.30 would be fitting one storm, so it is not
done. The bays still read 0.3-0.5 m low with every input inside its range: next is arm c (1/192 deg panhandle grid),
which needs an approval (~2.5 h CPU, over the 1 h standing approval).

## Amendment A2 (17 Dec 2026 00:45Z, before arm c runs)
- Approval: coordinator, CHI `registry/approvals/FloodSim/EXP-2026-420.json` (142e3be), cloud CPU, cap 12 core-h, no GPU.
- Arm c set-up: the full EXP-414 Michael box (-88.5..-82.0, 26.5..31.0) at 1/192 deg (1248 x 864), same mesh, same
  `build-grid.mjs` 4x4 sub-point mean, forcing H, blend R (`--blend-dx 28000`), Rmax and B as fitted. Only the grid
  changes. Gauge cells (nearest bed < -0.5 m): Cedar Key 0.32 km bed -2.85 (was 0.71, -2.85), Apalachicola 0.26 km
  -1.10 (0.64, -1.02), Panama City 0.49 km -4.11 (0.73, -4.97), PC Beach 0.33 km -3.99 (0.16, -3.11).
- Checkpoints: the parallel runner gained `resume` (restart from a sample-time state, bit for bit; new test in
  tests/run-regional-surge-tests.mjs), and run-regional.mjs writes a checkpoint every 6 model hours.
- Prediction: the narrow passes into St Andrew and Apalachicola bays carry more water at 500 m. Apalachicola up
  0.10-0.25 m, Panama City up 0.05-0.20 m, PC Beach and Cedar Key within 0.10 m of 418 R. Core median 0.36-0.45 m:
  FAIL against the 0.30 line. If the bays move less than 0.10 m, grid resolution is not the bay miss and the 1/96 grid
  stays; the remaining miss is then the forcing (wind over the bays, ERA5 grid) and the nesting hook is not worth
  building.
- Pass line unchanged (418's).
