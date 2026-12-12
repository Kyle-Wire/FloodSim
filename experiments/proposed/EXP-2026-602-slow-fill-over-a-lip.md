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
