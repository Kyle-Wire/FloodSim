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
