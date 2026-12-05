# Bridge face loss: sandbox cases (fixed before any run)

Written 5 Dec 2026, before the term existed in `src/`, so before any case below ran on it. RT-3 Revision 3
(configuration A+bridge) needs this sandbox to pass in both solvers before the term runs on any scored site.

## Background

FloodSim has no bridge losses. The model audit (CHI PR 188, gridzip-lab PR 39, sandbox F-B21) tested three ways to
add one on a CPUSolver channel, with the loss applied by the test script after each step:

| Way | K 0.05 | K 0.42 |
|---|---|---|
| Equivalent Manning's n from the hydraulic radius | 0.80× | 0.74× |
| Equivalent n from the 2D depth | 0.91× | 0.84× |
| Implicit face loss `hu ← hu / (1 + dt·K·|u| / (2·dx))` on the bridge row | 0.94× | 0.88× |

(× = modelled afflux over the hand afflux below.) The face loss was the only way inside ±15 % at both K. This
sandbox checks the same loss built into the solvers.

## The term

- `formLoss`: an optional solver option, one value per interior cell, in 1/m: the head-loss coefficient per metre of
  flow path. On a cell with depth above `hdry`, after friction, rain and infiltration, the speed is divided by
  `k = 1 + dt·kb·|u|` (or the implicit root `½(1 + √(1 + 4·dt·kb·|u|))` with `implicitFriction`, as F26 does for
  friction). Water depth is never changed, so mass is untouched.
- A cell band of total length L along the flow with `kb = K / (2L)` loses `K·V²/2g` of head across it.
- `bridgeLossField(fine, f, c, F, bridges, K)` in `src/channels.js` builds it from OpenStreetMap bridges: each solver
  cell gets `K · (share of its 1 m cells under the deck) / (2 · deck width)`, so the sum across the band is K / 2 per
  metre of deck along any straight path through it, whatever the cell size and alignment.
- Off by default. With local time stepping or the subgrid mode the solvers refuse it (an error, not a silent skip).

## Hand reference

Afflux (rise in water level just upstream of the bridge) for a loss K at upstream speed V and Froude number Fr, from
the momentum balance across a short loss in a rectangular channel with no change in width:
Δh = K·V²/(2g) / (1 − Fr²). This is the same reference the audit used. It is a first-order formula; Fr here is
about 0.34.

## Cases

**BR-1 Afflux, CPU.** The audit's channel: 40 m wide, walled, 2.5 km long, slope 0.001, n 0.035, Q 264 m³/s, 5 m
cells, the bridge row at x = 1,000 m, 2 h of model time, readings averaged over the last 30 min. Afflux = the
water level 100 m upstream with the loss minus the same without it (both relative to the bed). The loss comes from
`formLoss` on the bridge row with kb = K / (2 · 5 m), for K 0.05 and 0.42.
*Pass:* modelled afflux / hand afflux within 0.85 to 1.15 at both K.

**BR-2 Off is identical.** The BR-1 channel run for 10 min with no `formLoss`, with `formLoss` all zeros, and with a
loss on cells that are always dry. *Pass:* h, hu and hv bit-identical in all three (CPU).

**BR-3 Books.** BR-1 at K 0.42. *Pass:* the volume books close to 0.01 % of the inflow.

**BR-4 Still water.** A closed 20 × 20 basin of still water 1 m deep over a bumpy bed, with K 0.42 on a band
across it, 30 min. *Pass:* the largest speed stays under 1e-9 m/s (CPU).

**BR-5 The field.** `bridgeLossField` on a straight synthetic bridge, 8 m deck, across a 1 m fine grid at 0°, 30°
and 45°, coarsened to 1, 2 and 4 m cells. *Pass:* along every straight flow path that crosses the whole deck, the sum
of `kb · path length in the cell` is within 10 % of K / 2, at every angle and cell size.

**BR-6 Refusals.** `formLoss` with `lts` (CPU and GPU) and with `subgrid` (GPU) throws.

**BR-7 GPU agrees with CPU.** BR-1 at K 0.42 on the GPUSolver. *Pass:* afflux within 2 % or 2 mm of the CPU's,
whichever is larger; BR-2 and BR-4 rules hold to fp32 (still water: under 1e-6 m/s). Runs in `npm run test:gpu`
on a WebGPU adapter. If none is available where this is built, BR-7 is reported as not run, and the term is not
ready for A+bridge until it runs.

## What passing means

Passing says the solvers apply a known head loss correctly. It says nothing about which K a real bridge has, or
whether mapped bridges are where losses matter on real rivers: that is what configuration A+bridge measures, as a
non-gating result.

## Amendment A1 (5 Dec 2026, about 15:35 UTC; seen before writing: run 1, `results/2026-12-05T15-18-09-304Z.json`)

Run 1 (CPU, 17 min) gave: BR-1 K 0.05 pass (0.89×), **BR-1 K 0.42 fail (0.836×, rule 0.85)**, BR-3 pass, BR-4 pass,
BR-6 pass, BR-2 fail, BR-5 fail. No pass rule changes. What changed, and why:

- **BR-2's harness was wrong, not the solver.** Its "none" run stepped in 300 s chunks and its "zeros" and "dry only"
  runs in one 600 s call, so their last time steps differed. All three now step the same way. The rule is unchanged.
- **BR-5 found a real fault in `bridgeLossField`.** The first version (bridgeMask's discs, band taken as 2r + 1 cells)
  gave 0.71 to 1.02 of K/2 on bridges at 45°: the disc band is narrower than assumed across a diagonal. The field now
  takes the deck as the band within half the deck width of the line, each fine cell's share of it from 4 × 4 points in
  the cell, and divides by the deck width itself. This is a code fix tested against the unchanged rule, the sandbox loop.
- BR-1 K 0.42 stays a fail on run 1. The term is not tuned to it. The reported-only rows now add the afflux at 10, 50,
  100 and 300 m upstream, to show how the rise decays from the bridge; they cannot change the verdict.

The run after this amendment repeats every case on the committed code and is the record.
