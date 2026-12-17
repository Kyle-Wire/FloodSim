# EXP-2026-126: Fill batches sized to the steps they need: same end state, less GPU work? (short proposal, T2, standing approval)

Model / component: steady-flow fill (`warmUp` in app/map.js; `GPUSolver.advance`)   Owner: Improve river flooding, next cycle   Date: 17 Dec 2026   Status: Proposed
Champion commit: main 903cec0 (+ PR 120 tools)   Candidate: branch claude/project-thread-x81oxb, fill switch `fillK` (off = today's K = 64)   Flood type: river
Region: none (synthetic channel, no data bucket). Approval: standing approval 12 Dec (T2, CPU only in the cloud, < 1 h, no data).

**Why (written before running).** The fill advances the solver 2 s at a time (one inflow exchange each) with `advance(t, 64)`: 64
steps are dispatched per submit whatever the step needs, and steps past the target are zero-length but still run every kernel over
the grid. At 2 m with a 2-3 m deep channel a 2 s window needs ~8-20 steps, so most dispatched fill steps may be empty. The run loop
after the fill sizes its batches (`ceil(need / dtAvg) + 2`) and runs about 2x faster per model hour than the fill did in EXP-122-r2.

1. **Question.** Does sizing the fill's batches the way the run loop does leave the fill's end state bit for bit the same, and cut
   the steps dispatched? Kills H2 ("the fill wastes GPU work on empty steps") as a speed lead if the saving is small; kills the
   switch if any bit differs.
2. **Prediction.** Bit-identical h, hu, hv, the per-cell maxima and the volume books (zero-length steps are exact no-ops); dispatched
   steps per 2 s exchange fall at least 3x (from 64 to under 21) on a 2 m channel case.
3. **Test.** T2, cloud Chromium with SwiftShader WebGPU: a synthetic 2 m channel and floodplain (no data), constant inflow on one
   edge through `InflowLinks` + `LinkHub` (2 s), outlet held on the other; 1 h of fill twice, K = 64 and sized K; compare every
   solver storage buffer except the step counter and the uniforms. Script `benchmarks/cycles/c7/exp126/`.
4. **Pass line.** All compared buffers equal byte for byte AND dispatched steps reduced by >= 3x. Any byte different = switch
   dropped (it would change outputs); saving < 3x = H2 dropped as the main lead.
5. **Cost.** ~10 min cloud CPU, no GPU. Cheaper test considered: reading the kernels only (can't prove no-op in fp32).

## Result (append only, never edit the lines above)
A1 (17 Dec 02:40Z, before either arm ran; only a 120 s timing smoke on the 300 x 120 grid seen: dtAvg 0.095 s, 21 steps per 2 s,
62 s wall for 120 model s): SwiftShader is too slow for 1 h of fill twice, so each arm fills 1800 s on a 150 x 60 grid at 2 m, at
150 m3/s (about 1.6 x bankfull, so the banks overtop and wet/dry fronts move, the case where a zero-length step is least sure to be
a no-op). Pass line unchanged. At dtAvg ~0.1 s the sized K is ~23, so the >= 3x saving line may be missed narrowly; it stays as written.
17 Dec 2026 03:05Z, candidate 61f1de6, `benchmarks/cycles/c7/exp126/result.json` (cloud Chromium + SwiftShader, 150 x 60 at 2 m,
150 m3/s, 1800 s, 900 exchanges each arm; 4,529 cells wet at the end, 3,029 of them floodplain, so fronts moved).
- Water state and books: U (h, hu, hv, residual), U0, the per-cell maxima A, fluxes, edge outflow EO, inlet books, the clock and every
  volume book equal byte for byte (43 of 44 compared buffers). The one buffer that differs is TL, the per-step list of active tiles
  (22 bytes). Post hoc check (after this result, labelled as such): two runs at K = 64 with nothing changed also differ in TL (116 bytes),
  so TL's order is set by GPU atomics and is a scratch list, not state. Every buffer that carries water or books is identical.
- Steps dispatched: 57,600 (K 64) vs 27,097 (sized): 2.13x fewer (dtAvg 0.071 s, ~28 steps per 2 s window here). Wall 1389 s vs 585 s on SwiftShader (2.37x).
- Against line 4 AS WRITTEN: FAIL on both parts (one buffer differs; saving 2.13x < 3x). Read: the TL difference is the solver's own
  run-to-run scratch order, so the switch does not change outputs; the saving depends on the step size, and this synthetic case
  (deep, fast flow) has small steps. EXP-127 on the real Sicklerville fill (3.5 m3/s, shallow) measured 16.7x on THE-COW.
- Decision: switch kept OFF by default (the pass line was missed as written); a T3 on a real project that compares a full run with
  and without fillK=sized (outputs equal, fill time) is the next step before it can become the default. Kyle's pause (17 Dec 03:04Z)
  stopped the cycle here.
