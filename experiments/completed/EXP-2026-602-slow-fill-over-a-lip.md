# EXP-2026-602: Is the slow fill over a shallow lip physics or numerics?  (short proposal, T1/T2)

Model / component: FloodSim, surface solver at shallow overflow (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 2"   Date: 12 Dec 2026   Status: Proposed
Champion commit: `main` ea6fae7 (all switches default)   Candidate: none (no engine change; a measurement of the champion)   Flood type: sea-level rise

Background (Stages 1-4, short). EXP-2026-601 L1 (LaPlace, lake 1.91 m, drains off) left the site dry where still water
stands 0.31 m deep. The readout from saved outputs: the hollow behind a ~1.86 m lip was still rising ~1.2 cm/h at 12 h
(roughly a week to still water), and 81 % of the mismatch is that one patch. The previous cycle called this "slow fill,
not proven". Whether it is physics or a solver artefact decides what a report may say near a spill level: if physics,
bathtub is only an upper bound and a report needs a time-to-fill; if numerics, it is a solver error for Core and every
tide/surge run near a spill level is biased dry. Competing explanations:
- H-a (physics): free overflow at 5 cm head is small. A broad-crested weir passes q = sqrt(g) (2/3 H)^1.5 = 0.019 m²/s
  per metre of lip at H = 0.05 m; over a long, rough crest friction cuts it further. A narrow lip fills a hollow slowly.
- H-b (numerics): at 2-5 cm depth the solver under-delivers (dry/front thresholds hdry 1e-5 / hfront 1e-3, friction at
  thin depth, first cells of the wet front), so the real fill is faster than the model's.
- H-c (sink): infiltration (8.7k m³ in L1 over the box, ~0.2 m³/s average) eats the trickle before it reaches the hollow.
  Not tested here; only reported against the inflow this test measures.

1. **Question.** On 1 m cells (the production grid), does the champion's surface solver pass the discharge that open-
   channel hydraulics gives for free overflow at small heads? It kills H-b if it passes, and kills H-a as the full
   explanation of L1 if it fails.
2. **Prediction.** CPU reference solver (fp64, production settings hdry 1e-5, hfront 1e-3, dtDry 2), a 1D-like channel:
   lake held at a stage edge, deep approach, a flat crest, a steep drop to a free outfall. Steady discharge per metre
   of crest at heads H = 0.02, 0.05, 0.10, 0.20 m:
   (S) short crest, 3 m, n = 0.03: within 10 % of the ideal critical-flow weir (with approach velocity), at every head;
       I expect it 0-6 % low (numerical diffusion over three cells), slightly worse at 0.02 m.
   (L) long crest, 60 m, n = 0.035 (grass): within 15 % of a 1D gradually-varied-flow reference (Manning friction,
       critical depth at the crest's downstream end, energy at the upstream end = H; standard step written in this
       script, independent of the solver). I expect q at 0.05 m about 40-60 % of the short-crest weir.
   Unchanged: surface books at 1e-9 or better (CPU fp64). Reported, not judged: the same at 2 m cells; time to steady.
3. **Test.** T1 (analytic) + T2 (one process), `node benchmarks/slr/sandbox/lip.mjs`. Data bucket: SANDBOX (no observations).
4. **Pass line.** Pass = every (S) head within 10 % and every (L) head within 15 % on 1 m cells, books ≤ 1e-9. If any
   head ≥ 0.05 m is more than 15 % LOW, H-b stands: report it to Core as a finding (shallow-overflow under-delivery) and
   name the size of the bias; the L1 fail is then partly the solver's. If all pass, H-b is dropped and the slow fill is
   treated as physics; next step is a time-to-fill rule for near-spill levels (T1, no GPU).
5. **Cost.** Under 10 min cloud CPU, 0 GPU. Cheaper option considered: reading L1's saved outputs for the lip flux, but
   they are on THE-COW and hold no face fluxes, and they could not tell physics from numerics without a reference.

## Result (append only, never edit the lines above)
12 Dec 2026, ~2:20 PM ET. Commits c65b828 (proposal) and the sandbox commit before the run; champion ea6fae7 solver
unchanged. CPUSolver fp64, node 22, 18 s for all eight cases. Results `benchmarks/slr/sandbox/results/lip-2026-12-12T19-14-51-992Z-dx1.json`.

| head H | (S) 3 m crest, n 0.03: model / reference | (L) 60 m grass crest, n 0.035: model / reference |
|---|---|---|
| 0.02 m | 0.71 FAIL | 0.92 pass |
| 0.05 m | 0.70 FAIL | 0.90 pass |
| 0.10 m | 0.75 FAIL | 0.90 pass |
| 0.20 m | 0.83 FAIL | 0.92 pass |

Books 1e-15 on every run. Verdict against line 4: **FAIL** (every short-crest head is 17-30 % low; at 0.05 m it is 30 %
low, beyond the 15 % drop line). H-b stands as written: the solver under-delivers shallow overflow. Reported, not judged:
2 m cells are worse (S 0.60-0.75, L 0.87-0.91); `implicitFriction` changes nothing (within 0.01).

Prediction scored: (S) predicted 0-6 % low, got 17-30 % low: wrong. (L) predicted q at 0.05 m about 40-60 % of the
short-crest weir; the reference itself gives 14 % of the ideal weir (0.0027 vs 0.019 m²/s per m): wrong by a factor of
three, so friction on a long shallow grass crest throttles a 5 cm overflow far more than I expected. That part is physics.

Post-hoc diagnosis (written after the verdict, `benchmarks/slr/sandbox/lip-diag.mjs`, results `lip-diag-2026-12-12T19-23-44-504Z.json`,
chart `results/lip-result.png`). The scene's lip face is a 0.5 m bed rise inside one 1 m cell, so on the grid it is a step.
- Ramp the same rise over 10 m and the short crest lands within 3 % of the reference at every head (1.00-1.03), the long
  crest within 1 % (0.99-1.00). The crest and its friction are fine; the loss is at the step.
- With no friction at all (ideal weir), a one-cell step passes 0.56-0.80 of the ideal discharge; ramped, 0.79-1.01.
- At H = 0.05 m the shortfall grows with step height over head: Δz/H 0.4 → 1.06, 1 → 0.95, 2 → 0.83, 5 → 0.69,
  10 → 0.61, 20 → 0.57. Halving the cell (0.5 m) helps only a little (0.61 at Δz/H 10). A shortfall that depends on
  Δz/H and barely on dx is the known weakness of hydrostatic reconstruction (Audusse et al. 2004) at bed steps much taller
  than the flow: it reconstructs the face depth from the step's top and carries the deep cell's slow velocity
  (Morales de Luna, Castro Díaz and Parés, "Reliability of first order numerical schemes for solving shallow water system
  over abrupt topography", arXiv:1210.6265, opened 12 Dec 2026).
- Not run: the GPU path (`kernels.wgsl.js` uses the same reconstruction, line 248); a real sharp-edged broad-crested
  weir loses roughly 10-15 % at its entrance, so not all of a step's shortfall is wrong, but the head-dependence to 40 %
  is not physical.

What it means for L1 (LaPlace, lake 5 cm over a 1.86 m lip). Two things slow that fill and both are now shown in the
sandbox: (1) physics: a shallow overflow across tens of metres of grass passes about a seventh of a weir's discharge;
(2) numerics: where 1 m lidar makes the lip a sharp step several times taller than the head, the model passes a further
25-45 % less. Which one dominates at the LaPlace lip needs its profile on the 1 m DEM (THE-COW; CPU only). Finding
FLD-E6 for Core (shared numerics). Next most informative step: T0 lip profile at LaPlace (Δz/H on the approach), then a
step-aware face for Core to consider (the solver already has a weir face for barrier crests, `_weir`).
